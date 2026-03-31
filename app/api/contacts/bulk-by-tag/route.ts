import { NextResponse, NextRequest } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { contacts, contactTags } from '@/lib/db/schema';
import { inArray, eq, and, desc } from 'drizzle-orm';

export async function GET(request: NextRequest) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const searchParams = request.nextUrl.searchParams;
        const tagIdStr = searchParams.get('tagId');

        if (!tagIdStr) {
            return NextResponse.json({ error: 'tagId is required' }, { status: 400 });
        }

        const tagId = parseInt(tagIdStr);

        if (isNaN(tagId)) {
            return NextResponse.json({ error: 'Invalid tagId' }, { status: 400 });
        }

        const contactsWithTag = await db.select({
            contactId: contactTags.contactId
        }).from(contactTags).where(eq(contactTags.tagId, tagId));

        const validContactIds = contactsWithTag
            .map(c => c.contactId)
            .filter((id): id is number => id !== null);

        if (validContactIds.length === 0) {
            return NextResponse.json([]);
        }

        const teamContacts = await db.query.contacts.findMany({
            where: and(
                eq(contacts.teamId, team.id),
                inArray(contacts.id, validContactIds)
            ),
            orderBy: [desc(contacts.updatedAt)],
            with: {
                chat: {
                    columns: { remoteJid: true }
                }
            }
        });

        const formatted = teamContacts.map(c => ({
            ...c,
            phone: c.chat?.remoteJid?.split('@')[0]
        }));

        return NextResponse.json(formatted);

    } catch (error: any) {
        console.error('Fetch by tag error:', error);
        return NextResponse.json({ error: 'Error fetching contacts' }, { status: 500 });
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const searchParams = request.nextUrl.searchParams;
        const tagIdStr = searchParams.get('tagId');

        if (!tagIdStr) {
            return NextResponse.json({ error: 'tagId is required' }, { status: 400 });
        }

        const tagId = parseInt(tagIdStr);

        if (isNaN(tagId)) {
            return NextResponse.json({ error: 'Invalid tagId' }, { status: 400 });
        }

        // Find all contact IDs associated with this tag
        const contactsWithTag = await db.select({
            contactId: contactTags.contactId
        }).from(contactTags).where(eq(contactTags.tagId, tagId));

        const validContactIds = contactsWithTag
            .map(c => c.contactId)
            .filter((id): id is number => id !== null);

        if (validContactIds.length === 0) {
            return NextResponse.json({ success: true, deletedCount: 0 });
        }

        // Delete contacts belonging to the team that have this tag
        const deleted = await db.delete(contacts)
            .where(
                and(
                    eq(contacts.teamId, team.id),
                    inArray(contacts.id, validContactIds)
                )
            ).returning({ id: contacts.id });

        return NextResponse.json({ success: true, deletedCount: deleted.length });
    } catch (error: any) {
        console.error('Bulk delete by tag error:', error);
        return NextResponse.json({ error: 'Error deleting contacts' }, { status: 500 });
    }
}
