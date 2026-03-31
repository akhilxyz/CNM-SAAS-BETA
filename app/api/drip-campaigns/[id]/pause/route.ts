import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { eq, and } from 'drizzle-orm';
import { dripCampaigns, dripCampaignSubscribers } from '@/lib/db/schema';

export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { id } = await params;
        const campaignId = parseInt(id);

        const campaign = await db.query.dripCampaigns.findFirst({
            where: and(eq(dripCampaigns.id, campaignId), eq(dripCampaigns.teamId, team.id)),
        });
        if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });

        const isPaused = campaign.status === 'paused';
        const newStatus = isPaused ? 'active' : 'paused';

        await db.update(dripCampaigns)
            .set({ status: newStatus, updatedAt: new Date() })
            .where(eq(dripCampaigns.id, campaignId));

        // When pausing: clear nextExecuteAt so cron skips all subscribers
        if (newStatus === 'paused') {
            await db.update(dripCampaignSubscribers)
                .set({ nextExecuteAt: null, updatedAt: new Date() })
                .where(eq(dripCampaignSubscribers.dripCampaignId, campaignId));
        }

        return NextResponse.json({ success: true, status: newStatus });

    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Internal server error';
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
