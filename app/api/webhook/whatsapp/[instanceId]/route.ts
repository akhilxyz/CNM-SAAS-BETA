import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { whatsappEmbeddedInstances } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

/**
 * GET /api/webhook/whatsapp/[instanceId]
 * Meta webhook verification challenge.
 */
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ instanceId: string }> }
) {
    const { instanceId } = await params;
    const { searchParams } = new URL(req.url);

    const mode = searchParams.get('hub.mode');
    const token = searchParams.get('hub.verify_token');
    const challenge = searchParams.get('hub.challenge');

    if (mode !== 'subscribe' || !token || !challenge) {
        return new NextResponse('Bad Request', { status: 400 });
    }

    // Look up the instance and verify the token
    const instance = await db.query.whatsappEmbeddedInstances.findFirst({
        where: eq(whatsappEmbeddedInstances.id, instanceId),
    });

    if (!instance || instance.webhookVerifyToken !== token) {
        return new NextResponse('Forbidden', { status: 403 });
    }

    // Return the challenge to confirm the webhook
    return new NextResponse(challenge, { status: 200 });
}

/**
 * POST /api/webhook/whatsapp/[instanceId]
 * Processes incoming Meta webhook events for this specific instance.
 */
export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ instanceId: string }> }
) {
    try {
        const { instanceId } = await params;
        const body = await req.json();

        // Validate this is a WhatsApp Business Account event
        if (body.object !== 'whatsapp_business_account') {
            return NextResponse.json({ status: 'ignored' });
        }

        const entries = body.entry ?? [];
        for (const entry of entries) {
            const changes = entry.changes ?? [];
            for (const change of changes) {
                const value = change.value;
                if (!value) continue;

                // Process messages
                const messages = value.messages ?? [];
                for (const msg of messages) {
                    await processIncomingMessage(instanceId, msg, value.metadata);
                }

                // Process statuses (delivered, read, failed)
                const statuses = value.statuses ?? [];
                for (const status of statuses) {
                    await processMessageStatus(instanceId, status);
                }
            }
        }

        return NextResponse.json({ status: 'ok' });
    } catch (err: any) {
        console.error('[webhook/whatsapp] Error processing event:', err);
        // Always return 200 to Meta to prevent retries
        return NextResponse.json({ status: 'error', message: err.message });
    }
}

async function processIncomingMessage(
    instanceId: string,
    msg: any,
    metadata: any
) {
    // You can extend this to store messages in the DB or trigger Pusher events
    // For now we log the event. Existing chat processing continues via Evolution API webhook.
    console.log(`[webhook] Received message on instance ${instanceId}:`, {
        from: msg.from,
        type: msg.type,
        id: msg.id,
        timestamp: msg.timestamp,
    });

    // TODO: Optionally push to Pusher for real-time UI updates
    // const pusher = new Pusher(...)
    // await pusher.trigger(...)
}

async function processMessageStatus(instanceId: string, status: any) {
    console.log(`[webhook] Message status update on instance ${instanceId}:`, {
        id: status.id,
        status: status.status,
        timestamp: status.timestamp,
        recipientId: status.recipient_id,
    });
}
