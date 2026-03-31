import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { dripCampaigns } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { getTeamForUser } from '@/lib/db/queries';

export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { id } = await params;
        const campaignId = parseInt(id);

        if (isNaN(campaignId)) {
            return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
        }

        const campaign = await db.query.dripCampaigns.findFirst({
            where: and(
                eq(dripCampaigns.id, campaignId),
                eq(dripCampaigns.teamId, team.id)
            )
        });

        if (!campaign) {
            return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            campaign: {
                id: campaign.id,
                name: campaign.name,
                status: campaign.status,
                triggerConfig: campaign.triggerConfig || null,
                audienceConfig: campaign.audienceConfig || null,
                flowData: campaign.flowData || { nodes: [], edges: [] }
            }
        });

    } catch (error: any) {
        console.error('[FLOW_GET_ERROR]', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { id } = await params;
        const campaignId = parseInt(id);

        if (isNaN(campaignId)) {
            return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
        }

        const body = await request.json();
        const { flowData, triggerConfig, audienceConfig } = body;

        const updated = await db.update(dripCampaigns)
            .set({
                flowData: flowData || undefined,
                triggerConfig: triggerConfig !== undefined ? triggerConfig : undefined,
                audienceConfig: audienceConfig !== undefined ? audienceConfig : undefined,
                updatedAt: new Date()
            })
            .where(and(
                eq(dripCampaigns.id, campaignId),
                eq(dripCampaigns.teamId, team.id)
            ))
            .returning();

        if (!updated.length) {
            return NextResponse.json({ error: 'Campaign not found or unauthorized' }, { status: 404 });
        }

        return NextResponse.json({ success: true, message: 'Flow saved successfully' });
    } catch (error: any) {
        console.error('[FLOW_PUT_ERROR]', error);
        return NextResponse.json({ error: 'Failed to save flow' }, { status: 500 });
    }
}
