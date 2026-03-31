import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { evolutionInstances, wabaTemplates, chats, messages, teams, whatsappTokenLogs } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { formatMessageForFrontend } from '@/lib/db/messages';

export async function POST(request: Request) {
  try {
    const team = await getTeamForUser();
    if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const { recipientJid, templateId, instanceId, variables } = body;

    if (!recipientJid || !templateId || !instanceId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const instance = await db.query.evolutionInstances.findFirst({
      where: and(eq(evolutionInstances.id, parseInt(instanceId)), eq(evolutionInstances.teamId, team.id)),
    });

    const template = await db.query.wabaTemplates.findFirst({
      where: and(eq(wabaTemplates.id, parseInt(templateId)), eq(wabaTemplates.teamId, team.id)),
    });

    if (!instance || !instance.metaToken || !instance.metaPhoneNumberId) {
      return NextResponse.json({ error: 'Invalid or unconnected WABA instance' }, { status: 400 });
    }
    if (!template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    const isEmbedded = instance.connectionType === 'embedded';
    let teamRow = null;
    let tokenBalance = 0;

    if (isEmbedded) {
      teamRow = await db.query.teams.findFirst({
        where: eq(teams.id, team.id),
      });
      tokenBalance = teamRow ? (teamRow.totalTokens - Number(teamRow.tokenUsed)) : 0;

      if (tokenBalance <= 0) {
        return NextResponse.json({ error: 'Insufficient tokens to send template message.' }, { status: 402 });
      }
    }

    const payloadComponents = [];
    const dbComponents = template.components as any[];

    let finalMediaUrl = null;
    let finalMediaType = null;

    for (const comp of dbComponents) {
      if (comp.type === 'HEADER') {
        const params = [];

        // Handle Media Headers
        if (comp.format === 'IMAGE' || comp.format === 'VIDEO' || comp.format === 'DOCUMENT') {
          // Prioritize user-provided header_url
          const mediaValue = variables?.['header_url'];

          if (mediaValue) {
            finalMediaUrl = mediaValue;
            if (comp.format === 'IMAGE') finalMediaType = 'image/jpeg';
            else if (comp.format === 'VIDEO') finalMediaType = 'video/mp4';
            else if (comp.format === 'DOCUMENT') finalMediaType = 'application/pdf';
          }

          if (!mediaValue) {
            return NextResponse.json({
              error: `Media header requires a URL or file handle. Please provide a 'header_url' variable in the template payload.`,
              details: { component: comp.type, format: comp.format }
            }, { status: 400 });
          }

          // Determine if this is a file handle (ID) or a URL
          // File handles from Meta's upload API look like: "4:base64filename:base64mime:hash:metadata"
          // URLs start with http:// or https://
          const isUrl = mediaValue.startsWith('http://') || mediaValue.startsWith('https://');
          const isFileHandle = !isUrl && mediaValue.startsWith('4:');

          if (isUrl) {
            // It's a URL - check if it's from WhatsApp CDN (potentially expired)
            if (mediaValue.includes('scontent.whatsapp.net')) {
              console.warn(`[Template: ${template.name}] Using URL from WhatsApp CDN. This URL may be expired.`);
              console.warn(`URL: ${mediaValue.substring(0, 100)}...`);
            }

            // Pre-flight validation of the URL before submitting it to Meta
            try {
              const headResponse = await fetch(mediaValue, { method: 'HEAD' });

              if (!headResponse.ok) {
                return NextResponse.json({
                  error: `Media URL validation failed: The server returned status ${headResponse.status}. Meta requires the URL to be publicly accessible.`,
                  details: { url: mediaValue }
                }, { status: 400 });
              }

              const contentLength = headResponse.headers.get('content-length');
              if (contentLength) {
                const sizeInBytes = parseInt(contentLength, 10);
                const sizeInMB = sizeInBytes / (1024 * 1024);

                let maxMB = 16;
                if (comp.format === 'IMAGE') maxMB = 5;
                if (comp.format === 'DOCUMENT') maxMB = 100;

                if (sizeInMB > maxMB) {
                  return NextResponse.json({
                    error: `Media file is too large (${sizeInMB.toFixed(2)} MB). Meta limits ${comp.format.toLowerCase()}s to a maximum of ${maxMB} MB.`,
                    details: { sizeInMB, limit: maxMB }
                  }, { status: 400 });
                }
              }
            } catch (validationErr: any) {
              return NextResponse.json({
                error: `Media URL validation failed: Could not reach the server hosting this media. Ensure the URL is publicly reachable. Error: ${validationErr.message}`,
                details: { url: mediaValue }
              }, { status: 400 });
            }

            params.push({
              type: comp.format.toLowerCase(),
              [comp.format.toLowerCase()]: {
                link: mediaValue
              }
            });
          } else if (isFileHandle) {
            // It's a file handle from Meta's upload API - use as ID
            console.log(`[Template: ${template.name}] Using file handle (ID) for media header`);
            console.log(`File handle: ${mediaValue.substring(0, 50)}...`);

            params.push({
              type: comp.format.toLowerCase(),
              [comp.format.toLowerCase()]: {
                id: mediaValue
              }
            });
          } else {
            // Fallback: treat as link
            console.warn(`[Template: ${template.name}] Media value format unclear, treating as link: ${mediaValue.substring(0, 50)}...`);

            params.push({
              type: comp.format.toLowerCase(),
              [comp.format.toLowerCase()]: {
                link: mediaValue
              }
            });
          }
        }

        // Handle Text Headers with Variables
        if (comp.format === 'TEXT' && comp.text && comp.text.includes('{{')) {
          const textMatch = comp.text.match(/\{\{(\d+)\}\}/g);
          if (textMatch) {
            const expectedCount = textMatch.length;
            const vars = variables || {};
            // Assuming header variables are numbered? usually {{1}}
            // But wait, body variables are also numbered.
            // Meta treats them separately in components.

            for (let i = 1; i <= expectedCount; i++) {
              // We need a specific naming convention or just guess. 
              // Validating against body variables might be overlapping.
              const val = vars[`header_${i}`] || " "; // Fallback to space to avoid missing param error
              params.push({ type: 'text', text: val });
            }
          }
        }

        if (params.length > 0) {
          payloadComponents.push({
            type: 'header',
            parameters: params
          });
        }
      }

      if (comp.type === 'BODY') {
        const params = [];

        if (variables || (comp.text && comp.text.includes('{{'))) {
          const textMatch = comp.text.match(/\{\{(\d+)\}\}/g);

          if (textMatch) {
            const expectedCount = textMatch.length;
            const vars = variables || {};

            for (let i = 1; i <= expectedCount; i++) {
              const val = vars[i.toString()] || vars[Object.keys(vars)[i - 1]] || "";
              params.push({ type: 'text', text: val });
            }
          }
        }

        if (params.length > 0) {
          payloadComponents.push({
            type: 'body',
            parameters: params
          });
        }
      }
    }

    const metaPayload = {
      messaging_product: "whatsapp",
      to: recipientJid.replace('@s.whatsapp.net', '').replace(/\D/g, ''),
      type: "template",
      template: {
        name: template.name,
        language: { code: template.language },
        components: payloadComponents.length > 0 ? payloadComponents : undefined
      }
    };

    // Log the payload being sent to Meta for debugging
    // console.log(`[Template: ${template.name}] Sending to Meta API:`);
    // console.log('Payload:', JSON.stringify(metaPayload, null, 2));

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout

    let response;
    try {
      response = await fetch(
        `https://graph.facebook.com/v21.0/${instance.metaPhoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${instance.metaToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(metaPayload),
          signal: controller.signal
        }
      );
    } catch (fetchError: any) {
      if (fetchError.name === 'AbortError') {
        return NextResponse.json({ error: 'Connection to Meta API timed out. Please try again.' }, { status: 504 });
      }
      return NextResponse.json({ error: `Network error connecting to Meta: ${fetchError.message}` }, { status: 502 });
    } finally {
      clearTimeout(timeoutId);
    }

    const data = await response.json();

    // Log Meta's response
    console.log(`[Template: ${template.name}] Meta API Response:`, JSON.stringify(data, null, 2));

    if (!response.ok) {
      const errorObj = data.error || {};
      const userMessage = errorObj.error_user_msg;
      const userTitle = errorObj.error_user_title;
      const techMessage = errorObj.message || 'Unknown Meta error';
      let finalMessage = userMessage || techMessage;

      if (userTitle) {
        finalMessage = `${userTitle}: ${finalMessage}`;
      }

      console.error(`[Template: ${template.name}] Meta API Error:`, errorObj);

      return NextResponse.json({
        error: finalMessage,
        details: errorObj
      }, { status: response.status });
    }

    let savedMessage = null;

    await db.transaction(async (tx) => {
      // Token deduction
      if (isEmbedded) {
        tokenBalance--;
        await tx.update(teams)
          .set({
            tokenUsed: sql`${teams.tokenUsed} + 1`,
            updatedAt: new Date(),
          })
          .where(eq(teams.id, team.id));

        await tx.insert(whatsappTokenLogs).values({
          teamId: team.id,
          instanceId: instance.id,
          toNumber: recipientJid.replace('@s.whatsapp.net', ''),
          messageType: 'template',
          tokensUsed: 1,
        });
      }

      let chatId;
      const existingChat = await tx.query.chats.findFirst({
        where: and(eq(chats.teamId, team.id), eq(chats.remoteJid, recipientJid)),
        columns: { id: true }
      });

      if (existingChat) {
        chatId = existingChat.id;
        await tx.update(chats).set({
          lastMessageText: `📷 Template: ${template.name}`,
          lastMessageTimestamp: new Date(),
          lastMessageFromMe: true,
          lastMessageStatus: 'sent'
        }).where(eq(chats.id, chatId));
      } else {
        const [newChat] = await tx.insert(chats).values({
          teamId: team.id,
          remoteJid: recipientJid,
          instanceId: instance.id,
          name: recipientJid.split('@')[0],
          lastMessageText: `📷 Template: ${template.name}`,
          lastMessageTimestamp: new Date(),
          lastMessageFromMe: true,
          unreadCount: 0,
          lastMessageStatus: 'sent'
        }).returning({ id: chats.id });
        chatId = newChat.id;
      }

      const messageId = data.messages?.[0]?.id || `waba_${Date.now()}`;
      const componentsList = template.components as any[];
      const previewText = componentsList.find((c: any) => c.type === 'BODY')?.text || template.name;

      const newMessageData = {
        id: messageId,
        chatId: chatId,
        fromMe: true,
        messageType: 'templateMessage',
        text: previewText,
        timestamp: new Date(),
        status: 'sent' as const,
        isInternal: false,
        mediaUrl: finalMediaUrl,
        mediaMimetype: finalMediaType,
        quotedMessageText: JSON.stringify({
          hydratedTemplate: {
            hydratedContentText: previewText
          }
        })
      };

      const [inserted] = await tx.insert(messages).values(newMessageData).returning();
      savedMessage = inserted;
    });

    return NextResponse.json(formatMessageForFrontend(savedMessage || {}));

  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}