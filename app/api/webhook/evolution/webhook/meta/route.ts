import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { evolutionInstances } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

const EVOLUTION_URL = process.env.EVOLUTION_API_URL || 'http://localhost:8080';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const mode = searchParams.get('hub.mode');
        const token = searchParams.get('hub.verify_token');
        const challenge = searchParams.get('hub.challenge');

        const EXPECTED_TOKEN = process.env.NEXT_PUBLIC_EVOLUTION_WEBHOOK_TOKEN || process.env.AUTHENTICATION_API_KEY;

        console.log(`Meta Verification: Mode=${mode}, Token=${token}, Challenge=${challenge}`);

        if (mode === 'subscribe' && token === EXPECTED_TOKEN) {
            console.log('Verification successful (Local Check)');
            return new NextResponse(challenge, { status: 200 });
        }

        // Fallback: Proxy to Evolution if local check fails (or if you prefer to always proxy, but here we bypass)
        // logic below was failing.

        console.warn('Verification failed: Token mismatch or invalid mode.');
        return new NextResponse('Forbidden', { status: 403 });

    } catch (error: any) {
        console.error('Meta Webhook Proxy Error:', error);
        return NextResponse.json({ error: 'Failed to verify' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const { search } = new URL(request.url);
        const targetUrl = `${EVOLUTION_URL}/webhook/meta${search}`;
        const body = await request.text();

        // ---- Direct Meta Webhook Interceptor Bypass ----
        // Evolution API v2.2.3 and below crash on 'connectToWhatsapp' when receiving Meta webhooks.
        // We intercept the payload here and manually invoke our own webhook handler to ensure messages arrive.
        try {
            const bodyJson = JSON.parse(body);
            if (bodyJson.object === 'whatsapp_business_account' && bodyJson.entry) {
                const baseUrl = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;

                for (const entry of bodyJson.entry) {
                    for (const change of entry.changes || []) {
                        if (change.field === 'messages' && change.value) {
                            const metadata = change.value.metadata;
                            const phoneNumberId = metadata?.phone_number_id;

                            let instances: { instanceName: string; metaToken: string | null }[] = [];
                            if (phoneNumberId) {
                                instances = await db.query.evolutionInstances.findMany({
                                    where: eq(evolutionInstances.metaPhoneNumberId, phoneNumberId),
                                    columns: { instanceName: true, metaToken: true }
                                });
                            }

                            if (instances.length > 0) {
                                for (const instance of instances) {
                                    const instanceNameToUse = instance.instanceName;
                                    const metaTokenToUse = instance.metaToken;

                                    // 1. Process Messages (Incoming)
                                    if (change.value.messages) {
                                        for (const msg of change.value.messages) {
                                            const contact = change.value.contacts?.find((c: any) => c.wa_id === msg.from);
                                            const pushName = contact?.profile?.name || msg.from;

                                            let textBody = msg.text?.body;
                                            if (!textBody) {
                                                if (msg.button) textBody = msg.button.text;
                                                else if (msg.interactive) {
                                                    if (msg.interactive.type === 'button_reply') textBody = msg.interactive.button_reply.title;
                                                    else if (msg.interactive.type === 'list_reply') textBody = msg.interactive.list_reply.title;
                                                }
                                                else if (msg.image) textBody = msg.image.caption || "📷 Image";
                                                else if (msg.document) textBody = msg.document.caption || msg.document.filename || "📄 Document";
                                                else if (msg.video) textBody = msg.video.caption || "📹 Video";
                                                else if (msg.audio) textBody = "🎤 Audio";
                                            }

                                            if (textBody || msg.image || msg.document || msg.video || msg.audio) {
                                                let messageType = 'conversation';
                                                let mediaPayload: any = textBody;

                                                if (msg.image || msg.document || msg.video || msg.audio) {
                                                    let mediaObj = msg.image || msg.document || msg.video || msg.audio;

                                                    // Fetch the media URL from Meta Graph API using the media ID
                                                    if (mediaObj.id && metaTokenToUse) {
                                                        try {
                                                            const mediaRes = await fetch(`https://graph.facebook.com/v21.0/${mediaObj.id}`, {
                                                                headers: { 'Authorization': `Bearer ${metaTokenToUse}` }
                                                            });
                                                            if (mediaRes.ok) {
                                                                const mediaInfo = await mediaRes.json();
                                                                mediaPayload = {
                                                                    url: mediaInfo.url,
                                                                    mimetype: mediaInfo.mime_type,
                                                                    caption: textBody !== "📷 Image" && textBody !== "📄 Document" && textBody !== "📹 Video" && textBody !== "🎤 Audio" ? textBody : undefined
                                                                };
                                                                if (msg.document && msg.document.filename) {
                                                                    mediaPayload.fileName = msg.document.filename;
                                                                }
                                                            }
                                                        } catch (err) {
                                                            console.error('Failed to resolve Meta media URL:', err);
                                                        }
                                                    }

                                                    if (msg.image) messageType = 'imageMessage';
                                                    else if (msg.document) messageType = 'documentMessage';
                                                    else if (msg.video) messageType = 'videoMessage';
                                                    else if (msg.audio) messageType = 'audioMessage';
                                                }

                                                const evoPayload = {
                                                    event: "messages.upsert",
                                                    instance: instanceNameToUse,
                                                    data: {
                                                        key: {
                                                            remoteJid: `${msg.from}@s.whatsapp.net`,
                                                            fromMe: false,
                                                            id: msg.id
                                                        },
                                                        pushName: pushName,
                                                        messageContent: textBody,
                                                        message: {
                                                            [messageType === 'conversation' ? 'conversation' : messageType]: mediaPayload
                                                        },
                                                        messageType: messageType,
                                                        messageTimestamp: parseInt(msg.timestamp) || Math.floor(Date.now() / 1000),
                                                        source: "meta"
                                                    }
                                                };

                                                fetch(`${baseUrl}/api/webhook/evolution`, {
                                                    method: 'POST',
                                                    headers: { 'Content-Type': 'application/json' },
                                                    body: JSON.stringify(evoPayload)
                                                }).catch(console.error);
                                            }
                                        }
                                    }

                                    // 2. Process Statuses (Sent/Delivered/Read)
                                    if (change.value.statuses) {
                                        for (const status of change.value.statuses) {
                                            let mappedStatus = 'PENDING';
                                            if (status.status === 'sent') mappedStatus = 'SERVER_ACK';
                                            else if (status.status === 'delivered') mappedStatus = 'DELIVERY_ACK';
                                            else if (status.status === 'read') mappedStatus = 'READ';
                                            else if (status.status === 'failed') mappedStatus = 'ERROR';

                                            const evoStatusPayload = {
                                                event: "messages.update",
                                                instance: instanceNameToUse,
                                                data: {
                                                    key: {
                                                        remoteJid: `${status.recipient_id}@s.whatsapp.net`,
                                                        fromMe: true,
                                                        id: status.id
                                                    },
                                                    update: {
                                                        status: mappedStatus
                                                    }
                                                }
                                            };

                                            fetch(`${baseUrl}/api/webhook/evolution`, {
                                                method: 'POST',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify(evoStatusPayload)
                                            }).catch(console.error);
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } catch (e) {
            console.error('Error intercepting Meta Webhook:', e);
        }
        // ---- End Bypass ----

        // We still proxy to Evolution API just in case it's needed for internal routing or eventually fixed.
        const response = await fetch(targetUrl, {
            method: 'POST',
            headers: {
                'Content-Type': request.headers.get('Content-Type') || 'application/json',
            },
            body: body
        });

        const text = await response.text();

        // Even if Evolution API returns 500, we've parsed what we needed, so let's guarantee a 200 back to Meta so they don't block our webhook!
        if (response.status !== 200) {
            console.warn(`Evolution API Proxy failed with ${response.status}, spoofing 200 to keep Meta happy.`);
            return new NextResponse('OK', { status: 200 });
        }

        return new NextResponse(text, { status: response.status });
    } catch (error: any) {
        console.error('Meta Webhook Proxy POST Error:', error);
        // Meta will disable subscriptions if we return 500 continuously, always return 200 if possible.
        return new NextResponse('OK', { status: 200 });
    }
}
