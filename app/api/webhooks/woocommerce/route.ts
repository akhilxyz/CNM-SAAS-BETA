import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/lib/db/drizzle';
import { woocommerceSettings, woocommerceAutomations, woocommerceLogs, wabaTemplates, evolutionInstances, teams, whatsappTokenLogs, chats, contacts, tags, contactTags } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { mapWooCommercePayloadToTemplate } from '@/lib/woocommerce-mapper';

// Helper: ensure tag exists and return its id
async function getOrCreateTag(teamId: number, tagName: string): Promise<number> {
    const existing = await db.query.tags.findFirst({
        where: and(eq(tags.teamId, teamId), eq(tags.name, tagName))
    });
    if (existing) return existing.id;
    const [created] = await db.insert(tags).values({ teamId, name: tagName, color: 'purple' }).returning({ id: tags.id });
    return created.id;
}

// Helper: upsert contact + tag
async function saveWooCommerceContact(teamId: number, phone: string, name: string, instanceId: number) {
    try {
        const remoteJid = `${phone}@s.whatsapp.net`;

        // Find or create chat
        let chat = await db.query.chats.findFirst({
            where: and(eq(chats.teamId, teamId), eq(chats.remoteJid, remoteJid))
        });

        if (!chat) {
            const [newChat] = await db.insert(chats).values({
                teamId,
                instanceId,
                remoteJid,
                name,
                lastMessageText: '',
                lastMessageTimestamp: new Date(),
                lastMessageFromMe: false,
                unreadCount: 0,
                lastMessageStatus: 'sent'
            }).returning();
            chat = newChat;
        }

        // Find or create contact
        let contact = await db.query.contacts.findFirst({
            where: eq(contacts.chatId, chat.id)
        });

        if (!contact) {
            const [newContact] = await db.insert(contacts).values({
                teamId,
                chatId: chat.id,
                name
            }).returning();
            contact = newContact;
        }

        // Ensure 'woocommerce' tag exists and is applied
        const tagId = await getOrCreateTag(teamId, 'woocommerce');
        await db.insert(contactTags).values({ contactId: contact.id, tagId })
            .onConflictDoNothing();

    } catch (err: any) {
        console.error('[WC WEBHOOK] Failed to save contact:', err.message);
    }
}

// Note: WooCommerce webhooks send the signature in 'x-wc-webhook-signature'
// Topic in 'x-wc-webhook-topic'
export async function POST(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const teamIdParam = searchParams.get('teamId');

        if (!teamIdParam) {
            return NextResponse.json({ error: 'Missing teamId parameter' }, { status: 400 });
        }

        const teamId = parseInt(teamIdParam, 10);

        // 1. Fetch WooCommerce Settings for this team
        const settings = await db.query.woocommerceSettings.findFirst({
            where: eq(woocommerceSettings.teamId, teamId),
            with: {
                instance: true
            }
        });

        if (!settings || !settings.instanceId || !settings.instance) {
            return NextResponse.json({ error: 'WooCommerce not configured for this team' }, { status: 400 });
        }

        const instance = settings.instance;

        // 2. Verify Webhook Signature
        const rawBody = await request.text();
        const signatureHeader = request.headers.get('x-wc-webhook-signature');

        if (signatureHeader) {
            const generatedSignature = crypto
                .createHmac('sha256', settings.consumerSecret)
                .update(rawBody, 'utf8')
                .digest('base64');

            if (signatureHeader !== generatedSignature) {
                console.error('WooCommerce Webhook Signature mismatch');
                return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
            }
        }

        // 3. Parse Body & Resolve Topic
        const originalTopic = request.headers.get('x-wc-webhook-topic'); // e.g., 'order.created'
        if (!originalTopic) {
            return NextResponse.json({ error: 'Missing webhook topic' }, { status: 400 });
        }

        const payload = JSON.parse(rawBody);

        let mappedTopic = originalTopic;
        if (originalTopic === 'order.created') {
            if (payload.payment_method === 'cod') {
                mappedTopic = 'order.created.cod';
            }
        } else if (originalTopic === 'order.updated') {
            const status = payload.status;
            if (status) {
                mappedTopic = `order.updated.${status}`;
            }
        }

        // 4. Check if we have an active automation for this mapped topic (or fallback to original)
        let activeAutomation = await db.query.woocommerceAutomations.findFirst({
            where: and(
                eq(woocommerceAutomations.teamId, teamId),
                eq(woocommerceAutomations.eventType, mappedTopic),
                eq(woocommerceAutomations.isActive, true)
            ),
            with: {
                template: true
            }
        });

        // Fallback to original if we tried a subtopic (like COD) but it wasn't configured,
        // so we just normally process order.created
        if (!activeAutomation && mappedTopic !== originalTopic) {
            activeAutomation = await db.query.woocommerceAutomations.findFirst({
                where: and(
                    eq(woocommerceAutomations.teamId, teamId),
                    eq(woocommerceAutomations.eventType, originalTopic),
                    eq(woocommerceAutomations.isActive, true)
                ),
                with: {
                    template: true
                }
            });
        }

        if (!activeAutomation || !activeAutomation.template) {
            console.log(`[WC WEBHOOK] Ignored topic: ${mappedTopic}`);
            return NextResponse.json({ received: true, ignored: true });
        }

        const template = activeAutomation.template;
        const customerPhone = payload.billing?.phone ? payload.billing.phone.replace(/\D/g, '') : null;

        if (!customerPhone) {
            console.log(`[WC WEBHOOK] Order missing phone number`);
            return NextResponse.json({ error: 'No phone number provided' }, { status: 400 });
        }

        // 5. Build Template Variables using our custom Mapper engine
        const variablesArray = mapWooCommercePayloadToTemplate(mappedTopic, payload, payload.store?.name || 'Store');

        let bodyParameters: any[] = [];

        // Match them into Meta format
        // WooCommerce mapper returns an array. Meta needs objects: { type: 'text', text: 'value' }
        if (variablesArray.length > 0) {
            bodyParameters = variablesArray.map(v => ({ type: 'text', text: String(v).substring(0, 1024) }));
        }

        const payloadComponents = [];
        if (bodyParameters.length > 0) {
            payloadComponents.push({
                type: 'body',
                parameters: bodyParameters
            });
        }

        const metaPayload = {
            messaging_product: "whatsapp",
            to: customerPhone,
            type: "template",
            template: {
                name: template.name,
                language: { code: template.language },
                components: payloadComponents.length > 0 ? payloadComponents : undefined
            }
        };

        // 6. Send to Meta
        const response = await fetch(
            `https://graph.facebook.com/v21.0/${instance.metaPhoneNumberId}/messages`,
            {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${instance.metaToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(metaPayload)
            }
        );

        const data = await response.json();
        const success = response.ok;

        // Log the attempt
        await db.insert(woocommerceLogs).values({
            teamId,
            eventType: mappedTopic,
            orderId: payload.id ? payload.id.toString() : null,
            customerPhone: customerPhone,
            templateId: template.id,
            status: success ? 'success' : 'failed',
            error: success ? null : JSON.stringify(data.error || data)
        });

        if (!success) {
            console.error(`[WC WEBHOOK] Meta API Error:`, data.error);
        }

        // Deduct Token if Embedded instance
        if (success && instance.connectionType === 'embedded') {
            await db.update(teams)
                .set({
                    tokenUsed: sql`${teams.tokenUsed} + 1`,
                    updatedAt: new Date(),
                })
                .where(eq(teams.id, teamId));

            await db.insert(whatsappTokenLogs).values({
                teamId: teamId,
                instanceId: instance.id,
                toNumber: customerPhone,
                messageType: 'template_woocommerce',
                tokensUsed: 1,
            });
        }

        // Save customer as contact with 'woocommerce' tag
        if (success) {
            const customerName = `${payload.billing?.first_name || ''} ${payload.billing?.last_name || ''}`.trim() || 'WooCommerce Customer';
            await saveWooCommerceContact(teamId, customerPhone, customerName, instance.id);
        }

        return NextResponse.json({ received: true, success, data });

    } catch (error: any) {
        console.error('WooCommerce Webhook error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
