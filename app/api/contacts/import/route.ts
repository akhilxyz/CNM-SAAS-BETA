import { NextResponse, NextRequest } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { ActivityType, chats, contacts, contactTags, evolutionInstances, tags } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { logActivity } from '@/lib/db/activity';
import { enforceLimit } from '@/lib/limits';
import { triggerDripCampaignsForTag } from '@/lib/drip/drip-triggers';

export async function POST(request: NextRequest) {
    try {
        const team = await getTeamForUser();
        const user = await getUser();
        if (!team || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { contacts: importData, instanceId } = await request.json();

        if (!Array.isArray(importData) || importData.length === 0) {
            return NextResponse.json({ error: 'No contacts provided' }, { status: 400 });
        }

        try {
            // Check if we will exceed the limit before importing broadly
            // For simplicity, we just enforce the limit without exact calculation assuming they have space.
            // A more robust way is enforcing per-contact insertion, but for speed, we do an initial check.
            await enforceLimit(team.id, 'contacts');
        } catch (e: any) {
            return NextResponse.json({ error: e.message }, { status: 403 });
        }

        // Attempt to find a default instance if none provided
        let defaultInstanceId = instanceId;
        if (!defaultInstanceId) {
            const anyInstance = await db.query.evolutionInstances.findFirst({
                where: eq(evolutionInstances.teamId, team.id),
                columns: { id: true }
            });
            defaultInstanceId = anyInstance?.id || null;
        }

        let importedCount = 0;
        let skippedCount = 0;
        let errors = [];

        // Pre-cache existing tags for the team to avoid N+1 queries during bulk import
        const existingTagsList = await db.query.tags.findMany({
            where: eq(tags.teamId, team.id)
        });
        const tagsMap = new Map();
        existingTagsList.forEach(t => tagsMap.set(t.name.toLowerCase().trim(), t.id));

        for (const item of importData) {
            try {
                let { name, phone, tags: stringTags } = item;

                if (!phone || !name) {
                    skippedCount++;
                    errors.push(`Row missing name or phone: ${JSON.stringify(item)}`);
                    continue;
                }

                // Normalize Phone to remoteJid
                let targetPhone = String(phone).replace(/\D/g, '');
                if (targetPhone.length < 8) {
                    skippedCount++;
                    errors.push(`Invalid phone format: ${phone}`);
                    continue;
                }
                let targetJid = targetPhone + '@s.whatsapp.net';

                // Check if chat exists
                let chat = await db.query.chats.findFirst({
                    where: and(
                        eq(chats.teamId, team.id),
                        eq(chats.remoteJid, targetJid)
                    ),
                    columns: { id: true }
                });

                // Ensure chat exists
                if (!chat) {
                    try {
                        const [newChat] = await db.insert(chats).values({
                            teamId: team.id,
                            remoteJid: targetJid,
                            name: name,
                            instanceId: defaultInstanceId,
                            unreadCount: 0,
                        }).returning({ id: chats.id });
                        chat = newChat;
                    } catch (chatErr) {
                        // Might be a rare race condition, skip
                        skippedCount++;
                        continue;
                    }
                }

                if (!chat) {
                    skippedCount++;
                    continue;
                }

                // Check if contact already exists for this chat (prevent duplicates)
                const existingContact = await db.query.contacts.findFirst({
                    where: eq(contacts.chatId, chat.id)
                });

                if (existingContact) {
                    skippedCount++;
                    continue;
                }

                let importedContactId: number | null = null;
                let finalTagsToTrigger: number[] = [];

                await db.transaction(async (tx) => {
                    // Insert Contact
                    const [newContact] = await tx.insert(contacts)
                        .values({
                            teamId: team.id,
                            chatId: chat.id,
                            name: name,
                            updatedAt: new Date()
                        })
                        .returning();

                    // Handle Tags
                    if (stringTags && Array.isArray(stringTags) && stringTags.length > 0) {
                        const tagsToAttach: number[] = [];

                        for (let tagStr of stringTags) {
                            if (!tagStr || typeof tagStr !== 'string') continue;
                            tagStr = tagStr.trim();
                            const lowerTag = tagStr.toLowerCase();

                            if (tagsMap.has(lowerTag)) {
                                tagsToAttach.push(tagsMap.get(lowerTag));
                            } else {
                                // Create new tag dynamically
                                try {
                                    const [newTag] = await tx.insert(tags)
                                        .values({
                                            teamId: team.id,
                                            name: tagStr,
                                            color: 'gray'
                                        })
                                        .returning();

                                    tagsMap.set(lowerTag, newTag.id);
                                    tagsToAttach.push(newTag.id);
                                } catch (tagErr: any) {
                                    // Might trigger unique constraint if another parallel loop made it
                                    if (tagErr.code === '23505') {
                                        const raceTag = await tx.query.tags.findFirst({
                                            where: and(eq(tags.teamId, team.id), eq(tags.name, tagStr))
                                        });
                                        if (raceTag) {
                                            tagsMap.set(lowerTag, raceTag.id);
                                            tagsToAttach.push(raceTag.id);
                                        }
                                    }
                                }
                            }
                        }

                        if (tagsToAttach.length > 0) {
                            const uniqueTagsToAttach = [...new Set(tagsToAttach)];
                            finalTagsToTrigger = uniqueTagsToAttach;
                            const contactTagRows = uniqueTagsToAttach.map(tagId => ({
                                contactId: newContact.id,
                                tagId: tagId
                            }));
                            await tx.insert(contactTags).values(contactTagRows);
                        }
                    }
                    importedContactId = newContact.id;
                });

                if (importedContactId && finalTagsToTrigger.length > 0) {
                    for (const tagId of finalTagsToTrigger) {
                        triggerDripCampaignsForTag(team.id, importedContactId, tagId).catch(console.error);
                    }
                }

                importedCount++;
            } catch (rowError: any) {
                if (rowError.code === '23505') {
                    skippedCount++; // Silently skip if DB unique constraints hit on parallel contacts/chats
                } else {
                    skippedCount++;
                    errors.push(`Error on row ${item.name || item.phone}: ${rowError.message}`);
                }
            }
        }

        // Log bulk activity
        if (importedCount > 0) {
            await logActivity(team.id, user.id, ActivityType.CREATE_CONTACT);
        }

        return NextResponse.json({
            success: true,
            imported: importedCount,
            skipped: skippedCount,
            errors: errors.slice(0, 10) // Only return top 10 errors to avoid huge payloads
        }, { status: 200 });

    } catch (error: any) {
        console.error('Error importing contacts:', error.message);
        return NextResponse.json({ error: 'Internal server error: ' + error.message }, { status: 500 });
    }
}
