import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { eq, and, desc } from 'drizzle-orm';
import { dripCampaigns, chats, contacts, dripCampaignSubscribers } from '@/lib/db/schema';
import { enrollContact, advanceSubscriber } from '@/lib/drip-scheduler';

export const dynamic = 'force-dynamic';

// Simple in-memory debounce map: key -> timestamp of last request
const debounceMap = new Map<string, number>();

export async function POST(request: NextRequest) {
    try {
        const rawBody = await request.text();
        let payload: Record<string, unknown>;
        try {
            payload = JSON.parse(rawBody);
        } catch {
            return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
        }

        // 'phone' is the value in the trigger column.
        // 'phoneValue' (sent by newer Apps Scripts) is the explicit phone column value.
        // Fall back to 'phone' for backward compatibility.
        const phone = (payload.phoneValue ?? payload.phone) as string | undefined;
        const contactName = (payload.name as string | undefined) ?? undefined;
        const sheetId = payload.sheetId as string;
        const columnName = payload.columnName as string;

        if (!phone || !sheetId || !columnName) {
            return NextResponse.json({ error: 'Missing phone, sheetId, or columnName' }, { status: 400 });
        }

        const normalizedPhone = String(phone).replace(/\D/g, '');

        // Debounce using sheetId, column, and phone
        const debounceKey = `${sheetId}:${columnName}:${normalizedPhone}`;
        const now = Date.now();
        const lastSeen = debounceMap.get(debounceKey);

        // If triggered within the last 5 seconds, ignore this event to debounce keystrokes/saves
        if (lastSeen && now - lastSeen < 5000) {
            return NextResponse.json({ received: true, ignored: true, reason: 'Debouncelimit reached' });
        }

        // Update the timestamp
        debounceMap.set(debounceKey, now);

        // Find active campaign for this sheet setup
        const campaigns = await db.select().from(dripCampaigns).where(
            eq(dripCampaigns.status, 'active')
        );

        const matchingCampaign = campaigns.find(c => {
            const tc = c.triggerConfig as any;
            if (!tc || tc.type !== 'google_sheets') return false;
            return String(tc.sheetId) === String(sheetId) && String(tc.triggerColumn).toLowerCase() === String(columnName).toLowerCase();
        });

        if (!matchingCampaign) {
            console.log(`[DRIP WEBHOOK G-SHEETS] No active campaign found for sheetId ${sheetId} and column ${columnName}`);
            return NextResponse.json({ received: true, enrolled: false, reason: 'No matching campaign' });
        }

        // ── Find or create contact by phone ──────────────────────────────────
        // IMPORTANT: always filter by teamId so we never touch another team's data.
        const remoteJid = `${normalizedPhone}@s.whatsapp.net`;
        const displayName = contactName?.trim() || `Sheet Lead ${normalizedPhone}`;

        let matchingChat = await db.query.chats.findFirst({
            where: and(
                eq(chats.remoteJid, remoteJid),
                eq(chats.teamId, matchingCampaign.teamId),
            ),
            with: { contact: true },
        });

        let contact = (matchingChat as any)?.contact ?? null;

        if (!matchingChat) {
            console.log(`[DRIP WEBHOOK G-SHEETS] No CRM chat found for ${normalizedPhone}. Creating one.`);
            try {
                // Use onConflictDoNothing so a race-condition or Evolution-created chat
                // doesn't crash the whole enrollment.
                const inserted = await db.insert(chats).values({
                    teamId: matchingCampaign.teamId,
                    instanceId: matchingCampaign.instanceId,
                    remoteJid,
                    name: displayName,
                }).onConflictDoNothing().returning();

                if (inserted.length > 0) {
                    matchingChat = inserted[0] as any;
                } else {
                    // Chat was created by another process (Evolution API) — re-fetch it.
                    matchingChat = await db.query.chats.findFirst({
                        where: and(
                            eq(chats.remoteJid, remoteJid),
                            eq(chats.teamId, matchingCampaign.teamId),
                        ),
                        with: { contact: true },
                    }) ?? null as any;
                    contact = (matchingChat as any)?.contact ?? null;
                }
            } catch (err) {
                console.error('[DRIP WEBHOOK G-SHEETS] Error creating chat:', err);
                return NextResponse.json({ received: true, enrolled: false, reason: 'Failed to find/create CRM chat' });
            }
        }

        if (!matchingChat) {
            return NextResponse.json({ received: true, enrolled: false, reason: 'Could not resolve CRM chat' });
        }

        if (!contact) {
            console.log(`[DRIP WEBHOOK G-SHEETS] Chat exists but no contact record. Creating contact.`);
            try {
                const inserted = await db.insert(contacts).values({
                    teamId: matchingCampaign.teamId,
                    chatId: (matchingChat as any).id,
                    name: displayName,
                }).onConflictDoNothing().returning();

                if (inserted.length > 0) {
                    contact = inserted[0];
                } else {
                    // Contact already exists — re-fetch
                    contact = await db.query.contacts.findFirst({
                        where: eq(contacts.chatId, (matchingChat as any).id),
                    }) ?? null;
                }
            } catch (err) {
                console.error('[DRIP WEBHOOK G-SHEETS] Error creating contact:', err);
                return NextResponse.json({ received: true, enrolled: false, reason: 'Failed to create CRM contact' });
            }
        }

        if (!contact) {
            return NextResponse.json({ received: true, enrolled: false, reason: 'Could not resolve CRM contact' });
        }

        // Enroll contact
        const result = await enrollContact(matchingCampaign.id, contact.id, 'webhook');

        if (result.enrolled) {
            // Instantly try to advance the subscriber without awaiting
            db.query.dripCampaignSubscribers.findFirst({
                where: and(
                    eq(dripCampaignSubscribers.dripCampaignId, matchingCampaign.id),
                    eq(dripCampaignSubscribers.contactId, contact.id)
                ),
                orderBy: [desc(dripCampaignSubscribers.startedAt)]
            }).then(sub => {
                if (sub) {
                    console.log(`[DRIP WEBHOOK G-SHEETS] Instantly advancing sub ${sub.id}`);
                    advanceSubscriber(sub.id).catch(console.error);
                }
            }).catch(console.error);
        }

        return NextResponse.json({
            received: true,
            enrolled: result.enrolled,
            reason: result.reason,
        });

    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Unknown error';
        console.error('[DRIP WEBHOOK G-SHEETS]', msg);
        return NextResponse.json({ received: true, error: msg });
    }
}
