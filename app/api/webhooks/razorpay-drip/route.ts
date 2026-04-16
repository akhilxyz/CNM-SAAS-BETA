import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { eq, and } from 'drizzle-orm';
import { dripCampaigns, contacts, chats } from '@/lib/db/schema';
import { enrollContact } from '@/lib/drip-scheduler';
import type { TriggerConfig, GoalConfig } from '@/lib/drip/types';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

/**
 * POST /api/webhooks/razorpay-drip
 *
 * Handles Razorpay webhook events for drip campaigns.
 * - Verifies HMAC signature
 * - Finds campaigns with matching trigger or goal config
 * - Enrolls contacts (for trigger events) or stops journeys (for goal events)
 */
export async function POST(request: NextRequest) {
    const rawBody = await request.text();

    // 1. HMAC Verification
    const sig = request.headers.get('x-razorpay-signature');
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (secret && sig) {
        const expected = crypto
            .createHmac('sha256', secret)
            .update(rawBody)
            .digest('hex');
        if (sig !== expected) {
            return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
        }
    }

    const payload = JSON.parse(rawBody);
    const eventType: string = payload.event;

    // Extract phone from common Razorpay payload shapes
    const phone = extractPhoneFromRazorpay(payload);

    if (!phone) {
        console.log(`[RAZORPAY DRIP] No phone found in event ${eventType}`);
        return NextResponse.json({ received: true });
    }

    const normalizedPhone = phone.replace(/\D/g, '');

    // 2. Find matching CRM contact
    const matchingChat = await db.query.chats.findFirst({
        where: eq(chats.remoteJid, `${normalizedPhone}@s.whatsapp.net`),
        with: { contact: true },
    });
    const contact = (matchingChat as any)?.contact;

    if (!contact) {
        return NextResponse.json({ received: true, reason: 'Contact not in CRM' });
    }

    // 3. Find campaigns with this Razorpay event as trigger
    const allActiveCampaigns = await db.query.dripCampaigns.findMany({
        where: eq(dripCampaigns.status, 'active'),
    });

    for (const campaign of allActiveCampaigns) {
        const trigger = campaign.triggerConfig as unknown as TriggerConfig | null;
        const goal = campaign.goalConfig as unknown as GoalConfig | null;

        // Enroll if trigger matches
        if (trigger?.type === 'razorpay' && trigger.razorpayEvent === eventType) {
            await enrollContact(campaign.id, contact.id, 'razorpay');
        }

        // Mark goal achieved if goal matches
        if (goal?.type === 'razorpay_payment' && goal.razorpayEvent === eventType) {
            const { dripCampaignSubscribers } = await import('@/lib/db/schema');
            await db.update(dripCampaignSubscribers)
                .set({
                    status: 'goal_achieved',
                    goalAchievedAt: new Date(),
                    conversionSource: 'razorpay',
                    nextExecuteAt: null,
                    updatedAt: new Date(),
                })
                .where(
                    and(
                        eq(dripCampaignSubscribers.dripCampaignId, campaign.id),
                        eq(dripCampaignSubscribers.contactId, contact.id),
                        eq(dripCampaignSubscribers.status, 'running'),
                    )
                );
        }
    }

    return NextResponse.json({ received: true });
}

function extractPhoneFromRazorpay(payload: Record<string, unknown>): string | null {
    try {
        const p = (payload as any).payload;
        if (!p) return null;

        // 1. Direct payment contact
        if (p.payment?.entity?.contact) return p.payment.entity.contact;

        // 2. Check all entities and their notes
        for (const key of Object.keys(p)) {
            const entity = p[key]?.entity;
            if (!entity) continue;

            if (entity.contact) return entity.contact;

            // Checking notes block 
            if (entity.notes) {
                if (entity.notes.phone) return entity.notes.phone;
                if (entity.notes.contact) return entity.notes.contact;
                if (entity.notes.whatsapp) return entity.notes.whatsapp;
                if (entity.notes.phoneNumber) return entity.notes.phoneNumber;
            }
        }
    } catch {
        return null;
    }
    return null;
}
