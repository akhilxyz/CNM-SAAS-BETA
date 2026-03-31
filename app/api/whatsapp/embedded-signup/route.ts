import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { evolutionInstances } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { getUser } from '@/lib/db/queries';
import { getUserWithTeam } from '@/lib/db/queries';
import { encrypt } from '@/lib/encrypt';
import { randomUUID } from 'crypto';

const META_API_VERSION = 'v21.0';
const META_APP_ID = process.env.META_APP_ID!;
const META_APP_SECRET = process.env.META_APP_SECRET!;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000';

/**
 * POST /api/whatsapp/embedded-signup
 *
 * Receives the authorization code from the Meta Embedded Signup flow,
 * exchanges it for an access token, fetches WABA / Phone Number details,
 * encrypts the token, and stores the instance record.
 *
 * Body: { code: string }
 */
export async function POST(req: NextRequest) {
    try {
        const user = await getUser();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const userWithTeam = await getUserWithTeam(user.id);
        if (!userWithTeam?.teamId) {
            return NextResponse.json({ error: 'No team found for user' }, { status: 400 });
        }
        const teamId = userWithTeam.teamId;

        const { code, accessToken: directToken } = await req.json();
        if (!code && !directToken) {
            return NextResponse.json({ error: 'Authorization code or access token is required' }, { status: 400 });
        }

        if (!META_APP_ID || !META_APP_SECRET) {
            return NextResponse.json({ error: 'META_APP_ID and META_APP_SECRET must be configured' }, { status: 500 });
        }

        let accessToken: string;

        if (directToken) {
            // Scope-based FB.login() flow — token comes directly from the JS SDK
            accessToken = directToken;
        } else {
            // Embedded Signup flow — exchange code for token
            const tokenRes = await fetch(
                `https://graph.facebook.com/${META_API_VERSION}/oauth/access_token?` +
                new URLSearchParams({
                    client_id: META_APP_ID,
                    client_secret: META_APP_SECRET,
                    code,
                }),
                { cache: 'no-store' }
            );
            const tokenData = await tokenRes.json();
            if (!tokenRes.ok || !tokenData.access_token) {
                const msg = tokenData?.error?.message || 'Failed to exchange code for access token';
                return NextResponse.json({ error: msg }, { status: 400 });
            }
            accessToken = tokenData.access_token;
        }

        // ── Step 2: Fetch WABA and Phone Number details ──────────────────────────
        // 2a. Use debug_token to get the WABA IDs targeted by this token
        const debugTokenUrl = `https://graph.facebook.com/${META_API_VERSION}/debug_token?input_token=${accessToken}&access_token=${META_APP_ID}|${META_APP_SECRET}`;
        const debugRes = await fetch(debugTokenUrl, { cache: 'no-store' });
        const debugData = await debugRes.json();

        let wabaIds: string[] = [];
        if (debugRes.ok && debugData.data?.granular_scopes) {
            for (const scope of debugData.data.granular_scopes) {
                if (scope.scope === 'whatsapp_business_management' || scope.scope === 'whatsapp_business_messaging') {
                    if (Array.isArray(scope.target_ids)) {
                        wabaIds.push(...scope.target_ids);
                    }
                }
            }
        }

        wabaIds = Array.from(new Set(wabaIds));

        let businessManagerId = '';
        let wabaId = '';
        let businessName = '';
        let phoneNumberId = '';
        let displayPhoneNumber = '';

        // 2b. For each WABA, fetch its phone numbers
        for (const id of wabaIds) {
            // Include owner_business_info to get the Meta Business Manager ID if available
            const wabaDataRes = await fetch(
                `https://graph.facebook.com/${META_API_VERSION}/${id}?fields=id,name,owner_business_info,phone_numbers{id,display_phone_number,verified_name}`,
                { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' }
            );
            const wabaData = await wabaDataRes.json();

            const phones = wabaData.phone_numbers?.data ?? [];
            if (phones.length > 0) {
                wabaId = wabaData.id;
                businessName = wabaData.name ?? '';
                businessManagerId = wabaData.owner_business_info?.id ?? id; // Fallback to WABA ID if BM ID not returned
                phoneNumberId = phones[0].id;
                displayPhoneNumber = phones[0].display_phone_number ?? '';
                break;
            }
        }

        // 2c. Fallback for non-embedded signup tokens (e.g. system user without target_ids but has /me/businesses access)
        if (!phoneNumberId) {
            const wabaFallbackRes = await fetch(
                `https://graph.facebook.com/${META_API_VERSION}/me/businesses?fields=id,name,whatsapp_business_accounts{id,name,phone_numbers{id,display_phone_number,verified_name}}`,
                { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' }
            );
            const wabaFallbackData = await wabaFallbackRes.json();
            const businesses: any[] = wabaFallbackData?.data ?? [];
            for (const biz of businesses) {
                const wabas = biz.whatsapp_business_accounts?.data ?? [];
                for (const waba of wabas) {
                    const phones = waba.phone_numbers?.data ?? [];
                    if (phones.length > 0) {
                        businessManagerId = biz.id;
                        wabaId = waba.id;
                        businessName = biz.name ?? '';
                        phoneNumberId = phones[0].id;
                        displayPhoneNumber = phones[0].display_phone_number ?? '';
                        break;
                    }
                }
                if (phoneNumberId) break;
            }
        }

        if (!phoneNumberId) {
            return NextResponse.json({
                error: 'No WhatsApp phone numbers found. Please complete the onboarding and add a phone number in Meta Business Manager.',
            }, { status: 400 });
        }

        // ── Step 3: Encrypt access token ─────────────────────────────────────────
        let accessTokenEncrypted: string;
        try {
            accessTokenEncrypted = encrypt(accessToken);
        } catch {
            return NextResponse.json({ error: 'Encryption not configured. Set ENCRYPTION_KEY env variable.' }, { status: 500 });
        }

        // ── Step 4: Store instance ───────────────────────────────────────────────
        const webhookVerifyToken = randomUUID();

        const existingByPhone = await db.query.evolutionInstances.findFirst({
            where: and(
                eq(evolutionInstances.metaPhoneNumberId, phoneNumberId),
                eq(evolutionInstances.teamId, teamId)
            ),
        });

        let instanceId: number;

        if (existingByPhone) {
            // Re-auth — update token only
            await db.update(evolutionInstances)
                .set({
                    accessTokenEncrypted,
                    metaBusinessId: businessManagerId,
                    metaPhoneNumberId: phoneNumberId,
                    metaToken: accessToken,
                    metaAppId: META_APP_ID,
                    metaAppSecret: META_APP_SECRET,
                    businessName,
                    connectionType: 'embedded',
                    integration: 'WHATSAPP-BUSINESS',
                    updatedAt: new Date(),
                })
                .where(eq(evolutionInstances.id, existingByPhone.id));
            instanceId = existingByPhone.id;
        } else {
            const [inserted] = await db.insert(evolutionInstances).values({
                teamId,
                instanceName: `Embedded_${phoneNumberId}`,
                evolutionInstanceId: `embedded_${randomUUID()}`,
                metaBusinessId: businessManagerId,
                metaPhoneNumberId: phoneNumberId,
                metaToken: accessToken,
                metaAppId: META_APP_ID,
                metaAppSecret: META_APP_SECRET,
                accessTokenEncrypted,
                connectionType: 'embedded',
                integration: 'WHATSAPP-BUSINESS',
                businessName,
                coexistenceStatus: 'unknown',
            }).returning({ id: evolutionInstances.id });
            instanceId = inserted.id;
        }

        return NextResponse.json({
            success: true,
            instanceId,
            businessManagerId,
            wabaId,
            phoneNumberId,
            displayPhoneNumber,
            businessName,
            webhookUrl: `${APP_URL}/api/webhook/whatsapp/${instanceId}`,
        });
    } catch (err: any) {
        console.error('[embedded-signup] Error:', err);
        return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
    }
}
