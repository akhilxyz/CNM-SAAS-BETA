import { NextResponse, NextRequest } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { chats, messages, evolutionInstances } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { formatMessageForFrontend } from '@/lib/db/messages';
import { pusherServer } from '@/lib/pusher-server';
import { sendEmbeddedMessage } from '@/lib/whatsapp/send-message';

const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL || "http://localhost:8080";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { recipientJid, text, quotedMessageData, isInternal, instanceId } = body;

    if (!recipientJid || !text) {
      return NextResponse.json({ error: 'recipientJid and text are required' }, { status: 400 });
    }

    const team = await getTeamForUser();
    console.log(`[SendAPI] User Team ID: ${team?.id}`);

    if (!team) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ... (internal message logic skipped for brevity)

    if (isInternal) {
      // ...
      const chatConditions = [
        eq(chats.teamId, team.id),
        eq(chats.remoteJid, recipientJid)
      ];
      // ...
    }

    let activeInstance = null;
    let targetChat = null;

    if (instanceId) {
      console.log(`[SendAPI] Looking for instanceId: ${instanceId} for team ${team.id}`);
      activeInstance = await db.query.evolutionInstances.findFirst({
        where: and(eq(evolutionInstances.id, Number(instanceId)), eq(evolutionInstances.teamId, team.id))
      });
      console.log(`[SendAPI] Found specific instance by ID: ${activeInstance?.instanceName}`);

      if (activeInstance) {
        targetChat = await db.query.chats.findFirst({
          where: and(
            eq(chats.teamId, team.id),
            eq(chats.remoteJid, recipientJid),
            eq(chats.instanceId, activeInstance.id)
          )
        });
      }
    }

    if (!activeInstance) {
      // ... logic
      console.log(`[SendAPI] Specific instance not found (or not provided). Checking chat links...`);
      targetChat = await db.query.chats.findFirst({
        where: and(
          eq(chats.teamId, team.id),
          eq(chats.remoteJid, recipientJid)
        ),
        with: {
          instance: true
        }
      });

      if (targetChat && targetChat.instance) {
        activeInstance = targetChat.instance;
        console.log(`[SendAPI] Found instance via Chat: ${activeInstance.instanceName}`);
      }
    }

    if (!activeInstance) {
      console.log(`[SendAPI] Still no instance. Finding ANY instance for team...`);
      activeInstance = await db.query.evolutionInstances.findFirst({
        where: eq(evolutionInstances.teamId, team.id)
      });
      console.log(`[SendAPI] Default fallback instance: ${activeInstance?.instanceName}`);
    }

    if (!activeInstance || !activeInstance.instanceName || !activeInstance.accessToken) {
      console.error('[SendAPI] FAILED to find any connected instance.');
      return NextResponse.json({ error: 'No connected instance found to send the message.' }, { status: 404 });
    }

    const { instanceName, accessToken, id: dbInstanceId, connectionType } = activeInstance;

    let evolutionData: any = null;
    let messageTypeStr = 'conversation';
    let messageId = null;

    if (connectionType === 'embedded') {
      const payload = {
        type: 'text' as const,
        text: text
        // Note: Graph API implementation for quoting from this UI could fall back or omit quoted message
        // unless explicitly implemented in sendEmbeddedMessage
      };

      const result = await sendEmbeddedMessage(dbInstanceId, recipientJid, payload, false);
      if (!result.success) {
        return NextResponse.json({ error: result.error || 'Failed to send embedded message' }, { status: 500 });
      }

      messageId = result.messageId;
      evolutionData = {
        key: { id: messageId },
        message: { conversation: text },
        messageType: 'conversation'
      };
    } else {
      const evolutionPayload: any = {
        number: recipientJid,
        text: text,
      };

      if (quotedMessageData) {
        evolutionPayload.quoted = {
          key: { id: quotedMessageData.id },
          message: quotedMessageData.text ? { conversation: quotedMessageData.text } : undefined
        };
      }

      const evolutionResponse = await fetch(
        `${EVOLUTION_API_URL}/message/sendText/${instanceName}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': accessToken,
          },
          body: JSON.stringify(evolutionPayload),
        }
      );

      evolutionData = await evolutionResponse.json();

      if (!evolutionResponse.ok) {
        console.error(`Evolution API Error for ${instanceName}:`, evolutionData);
        return NextResponse.json({ error: evolutionData.error || 'Failed to send message via Evolution API.' }, { status: evolutionResponse.status });
      }

      messageId = evolutionData.key.id;
      messageTypeStr = evolutionData.messageType || (evolutionData.message?.text ? 'extendedTextMessage' : 'conversation');
    }

    let savedMessage: any = null;
    await db.transaction(async (tx) => {
      let finalChatId = targetChat?.id;

      if (!finalChatId) {
        const [newChat] = await tx.insert(chats).values({
          teamId: team.id,
          remoteJid: recipientJid,
          instanceId: dbInstanceId,
          name: recipientJid.split('@')[0],
          lastMessageText: text,
          lastMessageTimestamp: new Date(),
          lastMessageFromMe: true,
          unreadCount: 0,
          lastMessageStatus: 'sent'
        }).returning({ id: chats.id });

        finalChatId = newChat.id;
      } else {
        await tx.update(chats)
          .set({
            lastMessageText: text,
            lastMessageTimestamp: new Date(),
            lastMessageFromMe: true,
            unreadCount: 0,
            lastMessageStatus: 'sent'
          })
          .where(eq(chats.id, finalChatId));
      }

      const messageContent = evolutionData.message?.extendedTextMessage || evolutionData.message;
      const messageText = messageContent?.text || evolutionData.message?.conversation || text;

      const dbQuotedMessageId = quotedMessageData?.id || null;
      const dbQuotedMessageText = quotedMessageData ? JSON.stringify(quotedMessageData) : null;

      const newMessageData = {
        id: messageId || evolutionData.key.id,
        chatId: finalChatId,
        fromMe: true,
        messageType: messageTypeStr,
        text: messageText,
        timestamp: new Date(),
        status: 'sent' as const,
        mediaUrl: null,
        mediaMimetype: null,
        mediaCaption: null,
        mediaFileLength: null,
        mediaSeconds: null,
        mediaIsPtt: null,
        contactName: null,
        contactVcard: null,
        locationLatitude: null,
        locationLongitude: null,
        locationName: null,
        locationAddress: null,
        quotedMessageId: dbQuotedMessageId,
        quotedMessageText: dbQuotedMessageText,
        isInternal: false
      };

      const [insertedMessage] = await tx.insert(messages).values(newMessageData).onConflictDoNothing().returning();
      savedMessage = insertedMessage || newMessageData;

      // Ensure the frontend chat list bubbles this chat to the top
      const pusherChannel = `team-${team.id}`;
      await pusherServer.trigger(pusherChannel, 'chat-list-update', {
        id: finalChatId,
        lastMessageText: text,
        lastMessageTimestamp: new Date().toISOString(),
        lastMessageFromMe: true,
        lastMessageStatus: 'sent',
        remoteJid: recipientJid
      });
    });

    return NextResponse.json(formatMessageForFrontend(savedMessage || {}));

  } catch (error: any) {
    console.error('Error in /api/messages/send API:', error.message);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}