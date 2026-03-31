import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { eq, and, count, sql } from 'drizzle-orm';
import { dripCampaigns, dripCampaignSubscribers, dripMessageLogs } from '@/lib/db/schema';
import type { FlowGraph } from '@/lib/drip/types';

export const dynamic = 'force-dynamic';

export async function GET(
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

        // Total enrolled
        const enrolledRows = await db.select({ cnt: count() })
            .from(dripCampaignSubscribers)
            .where(eq(dripCampaignSubscribers.dripCampaignId, campaignId));
        const totalEnrolled = Number(enrolledRows[0]?.cnt ?? 0);

        // Active contacts
        const activeRows = await db.select({ cnt: count() })
            .from(dripCampaignSubscribers)
            .where(and(
                eq(dripCampaignSubscribers.dripCampaignId, campaignId),
                eq(dripCampaignSubscribers.status, 'running'),
            ));
        const activeContacts = Number(activeRows[0]?.cnt ?? 0);

        // Goals achieved
        const goalRows = await db.select({ cnt: count() })
            .from(dripCampaignSubscribers)
            .where(and(
                eq(dripCampaignSubscribers.dripCampaignId, campaignId),
                eq(dripCampaignSubscribers.status, 'goal_achieved'),
            ));
        const goalsAchieved = Number(goalRows[0]?.cnt ?? 0);

        // Per-node funnel from message logs
        const flow = campaign.flowData as unknown as FlowGraph | null;
        const nodeLabels: Record<string, string> = {};
        if (flow?.nodes) {
            for (const n of flow.nodes) {
                nodeLabels[n.id] = n.data?.label ?? n.type ?? n.id;
            }
        }

        // Group message logs by node_id and status
        const logAgg = await db.select({
            nodeId: dripMessageLogs.nodeId,
            status: dripMessageLogs.status,
            cnt: count(),
        })
            .from(dripMessageLogs)
            .innerJoin(dripCampaignSubscribers, eq(dripMessageLogs.subscriberId, dripCampaignSubscribers.id))
            .where(eq(dripCampaignSubscribers.dripCampaignId, campaignId))
            .groupBy(dripMessageLogs.nodeId, dripMessageLogs.status);

        // Build funnel structure
        const nodeMap: Record<string, { sent: number; failed: number; skipped: number }> = {};
        for (const row of logAgg) {
            if (!nodeMap[row.nodeId]) nodeMap[row.nodeId] = { sent: 0, failed: 0, skipped: 0 };
            if (row.status === 'sent') nodeMap[row.nodeId].sent = Number(row.cnt);
            else if (row.status === 'failed') nodeMap[row.nodeId].failed = Number(row.cnt);
            else if (row.status === 'skipped') nodeMap[row.nodeId].skipped = Number(row.cnt);
        }

        const funnel = Object.entries(nodeMap).map(([nodeId, stats]) => ({
            nodeId,
            nodeLabel: nodeLabels[nodeId] ?? nodeId,
            sent: stats.sent,
            failed: stats.failed,
            skipped: stats.skipped,
            total: stats.sent + stats.failed + stats.skipped,
        }));

        return NextResponse.json({
            totalEnrolled,
            activeContacts,
            goalsAchieved,
            conversionRate: totalEnrolled > 0 ? Math.round((goalsAchieved / totalEnrolled) * 100) : 0,
            funnel,
        });

    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Internal server error';
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
