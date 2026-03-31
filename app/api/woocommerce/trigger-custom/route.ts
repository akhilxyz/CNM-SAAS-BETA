import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { wabaTemplates, woocommerceSettings, woocommerceLogs, evolutionInstances, teams, whatsappTokenLogs, chats, messages } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import crypto from 'crypto';

// POST /api/woocommerce/trigger-custom?teamId=123
export async function POST(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const teamIdParam = searchParams.get('teamId');

        if (!teamIdParam) {
            return NextResponse.json({ error: 'Missing teamId parameter' }, { status: 400 });
        }

        const teamId = parseInt(teamIdParam, 10);

        // Authenticate the request via secret or matching consumer secret
        const authHeader = request.headers.get('authorization');

        const settings = await db.query.woocommerceSettings.findFirst({
            where: eq(woocommerceSettings.teamId, teamId),
            with: { instance: true }
        });

        if (!settings || !settings.instanceId || !settings.instance) {
            return NextResponse.json({ error: 'WooCommerce not configured for this team' }, { status: 400 });
        }

        // Simple auth check - require Consumer Secret as Bearer Token for safety
        if (!authHeader || authHeader.replace('Bearer ', '') !== settings.consumerSecret) {
            return NextResponse.json({ error: 'Unauthorized. Please provide Consumer Secret as Bearer token.' }, { status: 401 });
        }

        const instance = settings.instance;
        const body = await request.json();
        const { orderId, customerPhone, templateId, variables } = body;

        if (!customerPhone || !templateId) {
            return NextResponse.json({ error: 'customerPhone and templateId are required' }, { status: 400 });
        }

        const template = await db.query.wabaTemplates.findFirst({
            where: and(eq(wabaTemplates.id, parseInt(templateId, 10)), eq(wabaTemplates.teamId, teamId))
        });

        if (!template) {
            return NextResponse.json({ error: 'Template not found' }, { status: 404 });
        }

        // Format variables for Meta API
        let bodyParameters: any[] = [];
        if (variables && Array.isArray(variables)) {
            bodyParameters = variables.map(v => ({ type: 'text', text: String(v).substring(0, 1024) }));
        } else if (variables && typeof variables === 'object') {
            bodyParameters = Object.values(variables).map(v => ({ type: 'text', text: String(v).substring(0, 1024) }));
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
            to: customerPhone.replace(/\D/g, ''),
            type: "template",
            template: {
                name: template.name,
                language: { code: template.language },
                components: payloadComponents.length > 0 ? payloadComponents : undefined
            }
        };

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

        // Log the successful trigger
        await db.insert(woocommerceLogs).values({
            teamId,
            eventType: 'custom.trigger',
            orderId: orderId ? orderId.toString() : null,
            customerPhone: customerPhone,
            templateId: template.id,
            status: success ? 'success' : 'failed',
            error: success ? null : JSON.stringify(data.error || data)
        });

        if (!success) {
            return NextResponse.json({ error: 'Meta API Error', details: data.error }, { status: response.status });
        }

        // Deduct tokens
        if (instance.connectionType === 'embedded') {
            await db.update(teams)
                .set({
                    tokenUsed: sql`${teams.tokenUsed} + 1`,
                    updatedAt: new Date(),
                })
                .where(eq(teams.id, teamId));

            await db.insert(whatsappTokenLogs).values({
                teamId: teamId,
                instanceId: instance.id,
                toNumber: customerPhone.replace(/\D/g, ''),
                messageType: 'template_custom_trigger',
                tokensUsed: 1,
            });
        }

        return NextResponse.json({ success: true, message: 'Message sent successfully via Custom Trigger', data });

    } catch (error: any) {
        console.error('WooCommerce Custom Trigger error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
