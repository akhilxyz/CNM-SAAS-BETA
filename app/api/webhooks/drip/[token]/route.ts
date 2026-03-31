import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { eq } from 'drizzle-orm';
import { dripWebhookEndpoints, dripCampaigns, contacts, chats } from '@/lib/db/schema';
import { enrollContact } from '@/lib/drip-scheduler';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

/**
 * POST /api/webhooks/drip/[token]
 *
 * Public inbound webhook per drip campaign.
 * Validates the token, optionally verifies HMAC signature,
 * extracts the phone number from the payload, and enrolls the contact.
 *
 * Expected payload:
 *   { "phone": "919876543210", "name": "John Doe" }
 *   (field paths are configurable per campaign trigger config)
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ token: string }> }
) {
    const { token } = await params;

    try {
        // 1. Lookup webhook endpoint by token
        const endpoint = await db.query.dripWebhookEndpoints.findFirst({
            where: eq(dripWebhookEndpoints.token, token),
            with: { campaign: true },
        });

        if (!endpoint) {
            return NextResponse.json({ error: 'Invalid webhook token' }, { status: 400 });
        }

        // 2. HMAC signature verification (optional — only if secret is set)
        const rawBody = await request.text();

        if (endpoint.secret) {
            const sig = request.headers.get('x-webhook-signature');
            const expected = crypto
                .createHmac('sha256', endpoint.secret)
                .update(rawBody)
                .digest('hex');
            if (sig !== expected) {
                return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
            }
        }

        // 3. Parse body
        let payload: Record<string, unknown>;
        try {
            payload = JSON.parse(rawBody);
        } catch {
            return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
        }

        // 4. Extract phone number (support dot-notation paths, e.g. "contact.phone")
        const triggerConfig = endpoint.campaign.triggerConfig as Record<string, string> | null;
        const phoneField = triggerConfig?.phoneField ?? 'phone';
        const phone = getNestedValue(payload, phoneField);

        if (!phone) {
            return NextResponse.json({ error: `Phone field '${phoneField}' not found in payload` }, { status: 400 });
        }

        // 5. Find or create contact by phone (via chat remoteJid)
        const normalizedPhone = String(phone).replace(/\D/g, '');
        const matchingChat = await db.query.chats.findFirst({
            where: eq(chats.remoteJid, `${normalizedPhone}@s.whatsapp.net`),
            with: { contact: true },
        });

        const contact = (matchingChat as any)?.contact;
        if (!contact) {
            // Return 200 immediately — no such contact in CRM
            console.log(`[DRIP WEBHOOK] No CRM contact found for phone ${normalizedPhone}`);
            return NextResponse.json({ received: true, enrolled: false, reason: 'Contact not found in CRM' });
        }

        // 6. Enroll contact into campaign
        const result = await enrollContact(endpoint.campaignId, contact.id, 'webhook');

        return NextResponse.json({
            received: true,
            enrolled: result.enrolled,
            reason: result.reason,
        });

    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Unknown error';
        console.error('[DRIP WEBHOOK]', msg);
        // Always return 200 so the sender doesn't retry
        return NextResponse.json({ received: true, error: msg });
    }
}

/**
 * Safely get a nested value from an object using a dot-notation path.
 * e.g. getNestedValue({ contact: { phone: '91...' } }, 'contact.phone') → '91...'
 */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce<unknown>((acc, key) => {
        if (acc && typeof acc === 'object' && key in (acc as Record<string, unknown>)) {
            return (acc as Record<string, unknown>)[key];
        }
        return undefined;
    }, obj);
}
