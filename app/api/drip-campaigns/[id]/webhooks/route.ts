import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { eq, and } from 'drizzle-orm';
import { dripCampaigns, dripWebhookEndpoints } from '@/lib/db/schema';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

/** GET — list webhook endpoints for a campaign */
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { id } = await params;
        const campaign = await db.query.dripCampaigns.findFirst({
            where: and(eq(dripCampaigns.id, parseInt(id)), eq(dripCampaigns.teamId, team.id)),
        });
        if (!campaign) return NextResponse.json({ error: 'Not found' }, { status: 404 });

        const endpoints = await db.query.dripWebhookEndpoints.findMany({
            where: eq(dripWebhookEndpoints.campaignId, parseInt(id)),
        });

        const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';
        return NextResponse.json({
            endpoints: endpoints.map(ep => ({
                id: ep.id,
                url: `${baseUrl}/api/webhooks/drip/${ep.token}`,
                hasSecret: !!ep.secret,
                createdAt: ep.createdAt,
            })),
        });
    } catch (e: unknown) {
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

/** POST — create a new webhook endpoint for a campaign */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { id } = await params;
        const campaign = await db.query.dripCampaigns.findFirst({
            where: and(eq(dripCampaigns.id, parseInt(id)), eq(dripCampaigns.teamId, team.id)),
        });
        if (!campaign) return NextResponse.json({ error: 'Not found' }, { status: 404 });

        const body = await request.json().catch(() => ({}));
        const secret = body.secret ?? null;

        const token = crypto.randomBytes(24).toString('hex');
        const [endpoint] = await db.insert(dripWebhookEndpoints)
            .values({ campaignId: parseInt(id), token, secret })
            .returning();

        const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';
        return NextResponse.json({
            success: true,
            id: endpoint.id,
            url: `${baseUrl}/api/webhooks/drip/${endpoint.token}`,
            token: endpoint.token,
        });
    } catch (e: unknown) {
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

/** DELETE — remove a webhook endpoint */
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { id } = await params;
        const body = await request.json();
        const endpointId = parseInt(body.endpointId);

        await db.delete(dripWebhookEndpoints)
            .where(and(
                eq(dripWebhookEndpoints.id, endpointId),
                eq(dripWebhookEndpoints.campaignId, parseInt(id)),
            ));

        return NextResponse.json({ success: true });
    } catch (e: unknown) {
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
