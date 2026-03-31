import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { eq, desc, inArray, count, and } from 'drizzle-orm';
import { dripCampaigns, dripCampaignSubscribers, dripMessageLogs } from '@/lib/db/schema';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const campaigns = await db.query.dripCampaigns.findMany({
            where: eq(dripCampaigns.teamId, team.id),
            orderBy: [desc(dripCampaigns.createdAt)],
            with: {
                instance: {
                    columns: { id: true, instanceName: true, connectionType: true }
                }
            }
        });

        // For list view, we might also want to fetch basic trigger info per campaign
        // But doing it all in one query is tricky without mapping, so we'll do an IN query
        const campaignIds = campaigns.map(c => c.id);

        let messageStats: { campaignId: number, status: string, count: number }[] = [];
        let activeSubscribers: { campaignId: number, count: number }[] = [];

        if (campaignIds.length > 0) {
            // Stats for sent / failed from v3 dripMessageLogs
            messageStats = await db.select({
                campaignId: dripCampaignSubscribers.dripCampaignId,
                status: dripMessageLogs.status,
                count: count(dripMessageLogs.id)
            })
                .from(dripMessageLogs)
                .innerJoin(dripCampaignSubscribers, eq(dripMessageLogs.subscriberId, dripCampaignSubscribers.id))
                .where(inArray(dripCampaignSubscribers.dripCampaignId, campaignIds))
                .groupBy(dripCampaignSubscribers.dripCampaignId, dripMessageLogs.status) as any;

            // Stats for scheduled / pending from v3 subscribers table
            activeSubscribers = await db.select({
                campaignId: dripCampaignSubscribers.dripCampaignId,
                count: count(dripCampaignSubscribers.id)
            })
                .from(dripCampaignSubscribers)
                .where(and(
                    inArray(dripCampaignSubscribers.dripCampaignId, campaignIds),
                    eq(dripCampaignSubscribers.status, 'running')
                ))
                .groupBy(dripCampaignSubscribers.dripCampaignId) as any;
        }

        const formatted = campaigns.map(c => {
            const mStats = messageStats.filter(s => s.campaignId === c.id);
            const aStats = activeSubscribers.find(s => s.campaignId === c.id);

            return {
                ...c,
                trigger: c.triggerConfig || { type: 'Unknown' },
                stats: {
                    sent: Number(mStats.find(s => s.status === 'sent')?.count || 0),
                    failed: Number(mStats.find(s => s.status === 'failed')?.count || 0),
                    pending: Number(aStats?.count || 0)
                }
            };
        });

        return NextResponse.json({ dripCampaigns: formatted });

    } catch (error: any) {
        console.error('List Drip Campaigns Error:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
