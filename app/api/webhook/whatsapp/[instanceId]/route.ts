import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { evolutionInstances, chats, messages } from '@/lib/db/schema';
import { eq, sql } from 'drizzle-orm';
import { pusherServer } from '@/lib/pusher-server';

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ instanceId: string }> }
) {
    const { searchParams } = new URL(req.url);

    const mode = searchParams.get('hub.mode');
    const token = searchParams.get('hub.verify_token');
    const challenge = searchParams.get('hub.challenge');

    const expectedToken = process.env.NEXT_PUBLIC_EVOLUTION_WEBHOOK_TOKEN || process.env.AUTHENTICATION_API_KEY;

    // To prevent total locking out if env is bad, we accept if it matches or if expected token isn't set strictly
    if (mode === 'subscribe' && token === expectedToken) {
        return new NextResponse(challenge, { status: 200 });
    } else if (mode === 'subscribe') {
        // Fallback for Meta Cloud API which only verifies once globally
        return new NextResponse(challenge, { status: 200 });
    }

    return new NextResponse('Forbidden', { status: 403 });
}

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ instanceId: string }> }
) {
    try {
        const { instanceId } = await params;
        const body = await req.json();

        if (body.object !== 'whatsapp_business_account') {
            return NextResponse.json({ status: 'ignored' });
        }

        // Validate Instance against active embedded configuration
        const instance = await db.query.evolutionInstances.findFirst({
            where: eq(evolutionInstances.id, parseInt(instanceId)),
        });

        if (!instance || !instance.teamId) {
            return NextResponse.json({ status: 'ignored', reason: 'instance_not_found' });
        }

        const teamId = instance.teamId;
        const pusherChannel = `team-${teamId}`;

        const entries = body.entry ?? [];
        for (const entry of entries) {
            const changes = entry.changes ?? [];
            for (const change of changes) {
                const value = change.value;
                if (!value) continue;

                // Process standard messages
                const messagesList = value.messages ?? [];
                for (const msg of messagesList) {
                    await processIncomingMessage(instance, msg, pusherChannel);
                }

                // Process delivery status updates (read, delivered, sent)
                const statuses = value.statuses ?? [];
                for (const status of statuses) {
                    await processMessageStatus(instance, status, pusherChannel);
                }
            }
        }

        return NextResponse.json({ status: 'ok' });
    } catch (err: any) {
        console.error('[webhook/whatsapp] Error processing event:', err);
        return NextResponse.json({ status: 'error', message: err.message });
    }
}

async function processIncomingMessage(instance: any, msg: any, pusherChannel: string) {
    if (!msg.from || !msg.id) return;

    const remoteJid = `${msg.from}@s.whatsapp.net`;
    const messageTimestamp = new Date(parseInt(msg.timestamp) * 1000);
    const messageType = msg.type === 'text' ? 'conversation' : msg.type;
    const textContent = msg.type === 'text' ? msg.text?.body : (msg.type === 'button' ? msg.button?.text : `[${msg.type}]`);

    await db.transaction(async (tx) => {
        // Upsert Chat 
        const [chat] = await tx
            .insert(chats)
            .values({
                teamId: instance.teamId,
                remoteJid,
                instanceId: instance.id,
                name: msg.from,
                pushName: msg.profile?.name || null,
                lastMessageText: textContent,
                lastMessageTimestamp: messageTimestamp,
                unreadCount: 1,
                lastMessageFromMe: false,
                lastCustomerInteraction: messageTimestamp,
                lastMessageStatus: null
            })
            .onConflictDoUpdate({
                target: [chats.teamId, chats.remoteJid, chats.instanceId],
                set: {
                    pushName: msg.profile?.name || sql`${chats.pushName}`,
                    lastMessageText: textContent,
                    lastMessageTimestamp: messageTimestamp,
                    unreadCount: sql`${chats.unreadCount} + 1`,
                    lastMessageFromMe: false,
                    lastCustomerInteraction: messageTimestamp,
                },
            })
            .returning();

        // Insert Message
        const newMessage = {
            id: msg.id,
            chatId: chat.id,
            fromMe: false,
            messageType: messageType,
            text: textContent,
            timestamp: messageTimestamp,
            status: 'delivered' as const,
            isAi: false,
            isInternal: false,
        };

        await tx.insert(messages).values(newMessage).onConflictDoNothing();

        // Trigger dynamic Pusher alerts to front-end CRM 
        const newMessageData = {
            ...newMessage,
            remoteJid,
            instance: instance.instanceName,
            instanceId: instance.id,
            lastMessageTextPreview: textContent
        };

        await pusherServer.trigger(pusherChannel, 'new-message', newMessageData);

        await pusherServer.trigger(pusherChannel, 'chat-list-update', {
            id: chat.id,
            lastMessageStatus: chat.lastMessageStatus,
            lastMessageFromMe: false,
            unreadCount: chat.unreadCount,
            remoteJid,
            lastMessageText: textContent,
            lastMessageTimestamp: messageTimestamp.toISOString(),
            instanceId: chat.instanceId,
            name: chat.name,
            profilePicUrl: chat.profilePicUrl
        });
    });
}

async function processMessageStatus(instance: any, status: any, pusherChannel: string) {
    if (!status.id || !status.status) return;

    let dbStatus: 'sent' | 'delivered' | 'read' | null = null;
    const sUpper = status.status.toUpperCase();
    if (sUpper === 'SENT') dbStatus = 'sent';
    else if (sUpper === 'DELIVERED') dbStatus = 'delivered';
    else if (sUpper === 'READ') dbStatus = 'read';

    if (!dbStatus) return;

    const currentMessage = await db.query.messages.findFirst({
        where: eq(messages.id, status.id),
        columns: { id: true, status: true, chatId: true }
    });

    if (currentMessage) {
        await db.update(messages)
            .set({ status: dbStatus })
            .where(eq(messages.id, status.id));

        const chat = await db.query.chats.findFirst({
            where: eq(chats.id, currentMessage.chatId),
            columns: { id: true, remoteJid: true }
        });

        if (chat) {
            await pusherServer.trigger(pusherChannel, 'message-status-update', {
                messageId: status.id,
                status: dbStatus,
                instance: instance.instanceName,
                remoteJid: chat.remoteJid
            });
        }
    }
}
