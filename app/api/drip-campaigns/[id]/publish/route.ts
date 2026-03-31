import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { eq, and, inArray } from 'drizzle-orm';
import { dripCampaigns, contacts, contactTags, dripCampaignSubscribers } from '@/lib/db/schema';
import type { FlowGraph } from '@/lib/drip/types';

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

        // Validate flow has at least a trigger node
        const flow = campaign.flowData as unknown as FlowGraph | null;
        if (!flow?.nodes?.length) {
            return NextResponse.json({ error: 'Flow is empty. Add nodes before publishing.' }, { status: 400 });
        }
        const hasTrigger = flow.nodes.some(n => n.type === 'trigger');
        if (!hasTrigger) {
            return NextResponse.json({ error: 'Flow must have a Trigger node.' }, { status: 400 });
        }
        const hasMessageOrAction = flow.nodes.some(n => n.type === 'message' || n.type === 'action');
        if (!hasMessageOrAction) {
            return NextResponse.json({ error: 'Flow must have at least one Message or Action node.' }, { status: 400 });
        }

        await db.update(dripCampaigns)
            .set({ status: 'active', updatedAt: new Date() })
            .where(eq(dripCampaigns.id, campaignId));

        if (campaign.type === 'schedule') {
            const config = campaign.triggerConfig as any;
            if (config?.scheduledAt && config?.audienceMode) {
                const scheduledAt = new Date(config.scheduledAt);
                // Find contacts based on audienceMode
                let targetContacts: { id: number }[] = [];
                if (config.audienceMode === 'all') {
                    targetContacts = await db.query.contacts.findMany({
                        where: eq(contacts.teamId, team.id),
                        columns: { id: true },
                    });
                } else if (config.audienceMode === 'tags' && config.audienceTagIds?.length) {
                    const matchedTags = await db.query.contactTags.findMany({
                        where: inArray(contactTags.tagId, config.audienceTagIds),
                        columns: { contactId: true },
                    });
                    const uniqueIds = Array.from(new Set(matchedTags.map(t => t.contactId)));
                    targetContacts = uniqueIds.map(id => ({ id }));
                }

                if (targetContacts.length > 0) {
                    // Check existing enrollments to prevent duplicates
                    const existing = await db.query.dripCampaignSubscribers.findMany({
                        where: eq(dripCampaignSubscribers.dripCampaignId, campaignId),
                        columns: { contactId: true }
                    });
                    const existingSet = new Set(existing.map(s => s.contactId));
                    const toEnroll = targetContacts.filter(c => !existingSet.has(c.id));

                    if (toEnroll.length > 0) {
                        const triggerNode = flow?.nodes?.find(n => n.type === 'trigger');
                        const firstEdge = flow?.edges?.find(e => e.source === triggerNode?.id);
                        const firstNode = firstEdge ? flow?.nodes?.find(n => n.id === firstEdge.target) : null;
                        const initialNodeId = firstNode?.id ?? triggerNode?.id;

                        const chunkSize = 100;
                        for (let i = 0; i < toEnroll.length; i += chunkSize) {
                            const chunk = toEnroll.slice(i, i + chunkSize).map(c => ({
                                dripCampaignId: campaignId,
                                contactId: c.id,
                                status: 'running',
                                currentNodeId: initialNodeId,
                                nextExecuteAt: scheduledAt,
                                conversionSource: 'schedule',
                                state: {},
                            }));
                            await db.insert(dripCampaignSubscribers).values(chunk);
                        }
                    }
                }
            }
        }

        return NextResponse.json({ success: true, status: 'active' });

    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Internal server error';
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
