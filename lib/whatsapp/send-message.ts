/**
 * Token-gated WhatsApp message sending.
 *
 * For embedded instances (connection_type = 'embedded'):
 *   - Check token balance → block if 0
 *   - Send via Meta Graph API
 *   - Deduct 1 token and log
 *
 * For existing instances (manual WABA / Baileys):
 *   - No change — just return false so callers use their own existing path.
 *
 * IMPORTANT: This does NOT replace the existing Evolution API send paths.
 * It is ONLY invoked for embedded instances from the new embedded dashboard flow.
 */

import { db } from '@/lib/db/drizzle';
import { evolutionInstances, teams, whatsappTokenLogs } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { decrypt } from '@/lib/encrypt';

const META_API_VERSION = 'v21.0';

export type SendMessagePayload =
    | { type: 'text'; text: string }
    | { type: 'template'; templateName: string; languageCode: string; components?: any[] }
    | { type: 'media'; mediaType: 'image' | 'video' | 'document'; url: string; caption?: string };

export type SendResult =
    | { success: true; messageId: string }
    | { success: false; error: string; code?: string };

/**
 * Send a WhatsApp message from an embedded instance with token validation.
 */
export async function sendEmbeddedMessage(
    instanceId: string | number,
    toNumber: string,
    payload: SendMessagePayload,
    deductToken: boolean = true
): Promise<SendResult> {
    // 1. Fetch instance
    const instance = await db.query.evolutionInstances.findFirst({
        where: eq(evolutionInstances.id, Number(instanceId)),
    });
    if (!instance) return { success: false, error: 'Instance not found' };
    if (instance.connectionType !== 'embedded') return { success: false, error: 'Instance is not embedded' };

    // 2. Token check (only if deducting token)
    let teamRow = null;
    let balance = 0;

    if (deductToken) {
        teamRow = await db.query.teams.findFirst({
            where: eq(teams.id, instance.teamId),
        });
        balance = teamRow ? (teamRow.totalTokens - Number(teamRow.tokenUsed)) : 0;
        if (balance <= 0) {
            return { success: false, error: 'Insufficient tokens. Please contact your administrator.', code: 'NO_TOKENS' };
        }
    }

    // 3. Decrypt access token or fallback to plain text
    let accessToken: string;
    try {
        accessToken = decrypt(instance.accessTokenEncrypted || '');
    } catch (e) {
        console.warn(`[Embedded:${instanceId}] Decryption failed, falling back to plain text metaToken:`, (e as any).message);
        if (instance.metaToken) {
            accessToken = instance.metaToken;
        } else {
            return { success: false, error: 'Failed to decrypt access token and no plain text fallback found' };
        }
    }

    // 4. Build Meta API message body
    let messageBody: any = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: toNumber.replace(/\D/g, ''),
    };

    if (payload.type === 'text') {
        messageBody.type = 'text';
        messageBody.text = { body: payload.text, preview_url: false };
    } else if (payload.type === 'template') {
        messageBody.type = 'template';
        messageBody.template = {
            name: payload.templateName,
            language: { code: payload.languageCode },
            components: payload.components ?? [],
        };
    } else if (payload.type === 'media') {
        messageBody.type = payload.mediaType;
        messageBody[payload.mediaType] = { link: payload.url, caption: payload.caption };
    }

    // 5. Send via Meta Graph API
    const res = await fetch(
        `https://graph.facebook.com/${META_API_VERSION}/${instance.metaPhoneNumberId}/messages`,
        {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(messageBody),
        }
    );

    const data = await res.json();

    if (!res.ok) {
        const errMsg = data?.error?.message || `Graph API error ${res.status}`;
        return { success: false, error: errMsg };
    }

    const messageId = data?.messages?.[0]?.id ?? 'unknown';

    // 6. Deduct token atomically
    if (deductToken) {
        await db.transaction(async (tx) => {
            await tx
                .update(teams)
                .set({
                    tokenUsed: sql`${teams.tokenUsed} + 1`,
                    updatedAt: new Date(),
                })
                .where(eq(teams.id, instance.teamId));

            await tx.insert(whatsappTokenLogs).values({
                teamId: instance.teamId,
                instanceId: instance.id,
                toNumber,
                messageType: payload.type,
                tokensUsed: 1,
            });
        });
    }

    return { success: true, messageId };
}
