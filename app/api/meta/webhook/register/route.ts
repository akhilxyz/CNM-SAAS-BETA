
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { appId, appSecret } = body;

        console.log(`[MetaWebhook] Registering webhook for App ID: ${appId}`);

        if (!appId || !appSecret) {
            return NextResponse.json({ error: 'App ID and App Secret are required.' }, { status: 400 });
        }

        // Basic validation
        if (appSecret.startsWith('EA')) {
            return NextResponse.json({ error: 'App Secret looks like an Access Token (starts with EA). Please provide the actual App Secret.' }, { status: 400 });
        }

        // 1. Generate App Access Token
        console.log('[MetaWebhook] Generating App Access Token...');
        const tokenParams = new URLSearchParams({
            client_id: appId,
            client_secret: appSecret,
            grant_type: 'client_credentials'
        });

        const tokenResponse = await fetch(`https://graph.facebook.com/oauth/access_token?${tokenParams.toString()}`);
        const tokenData = await tokenResponse.json();

        if (!tokenResponse.ok) {
            console.error('Token Generation Failed:', tokenData);
            throw new Error(tokenData.error?.message || 'Failed to generate App Access Token');
        }

        const appAccessToken = tokenData.access_token;
        console.log('[MetaWebhook] App Access Token generated.');

        // 2. Register Webhook
        // Construct Callback URL
        // We use the same URL format that was printed in the settings page alert
        // The base URL from env + /webhook/meta (assuming this is the correct path for the Evolution/Proxy handler)
        // Wait, the logs showed: /api/webhook/evolution/webhook/meta as the URL being hit by Meta.
        // And the user was told to use: NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL which is .../api/webhook/evolution
        // But the user request said: "it still showing https://.../api/webhook/evolution/webhook/meta"
        // Let's look at the .env again.
        // NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL=https://.../api/webhook/evolution
        // The verification logic is at app/api/webhook/evolution/webhook/meta/route.ts
        // So the actual URL Meta should hit is: ${NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL}/webhook/meta ??
        // No, wait. 
        // File: app/api/webhook/evolution/webhook/meta/route.ts
        // This file handles GET requests for verification.
        // The path to this file in Next.js routing is /api/webhook/evolution/webhook/meta

        // Let's verify the actual publicly accessible URL.
        // If NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL is https://domain.com/api/webhook/evolution
        // Then appending /webhook/meta results in https://domain.com/api/webhook/evolution/webhook/meta
        // Which matches the file path app/api/webhook/evolution/webhook/meta/route.ts
        // Correct.

        const baseUrl = process.env.NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL?.replace(/\/+$/, ''); // remove trailing slash
        const verifyToken = process.env.NEXT_PUBLIC_EVOLUTION_WEBHOOK_TOKEN;

        if (!baseUrl || !verifyToken) {
            console.error('[MetaWebhook] Missing environment variables:', {
                hasUrl: !!baseUrl,
                hasToken: !!verifyToken
            });
            return NextResponse.json({
                error: 'Missing required environment variables. Please check NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL and NEXT_PUBLIC_EVOLUTION_WEBHOOK_TOKEN in your Google Cloud Build trigger substitutions or .env file.'
            }, { status: 400 });
        }

        const callbackUrl = `${baseUrl}/webhook/meta`;

        console.log(`[MetaWebhook] Registering webhook with Callback URL: ${callbackUrl}`);

        const subscriptionParams = new URLSearchParams({
            object: 'whatsapp_business_account',
            callback_url: callbackUrl,
            fields: 'messages,message_template_status_update',
            verify_token: verifyToken!,
            access_token: appAccessToken
        });

        const subscriptionResponse = await fetch(`https://graph.facebook.com/${appId}/subscriptions`, {
            method: 'POST',
            body: subscriptionParams
        });

        const subscriptionData = await subscriptionResponse.json();

        if (!subscriptionResponse.ok) {
            console.error('Subscription Failed:', subscriptionData);
            throw new Error(subscriptionData.error?.message || 'Failed to register webhook');
        }

        if (subscriptionData.success) {
            console.log('[MetaWebhook] Webhook registered successfully.');
            return NextResponse.json({ success: true, message: 'Webhook registered successfully' });
        } else {
            throw new Error('Meta returned unsuccessful status');
        }

    } catch (error: any) {
        console.error('Webhook Registration Error:', error);
        return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
    }
}
