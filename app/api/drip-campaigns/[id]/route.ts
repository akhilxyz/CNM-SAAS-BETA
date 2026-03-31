import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { dripCampaigns } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { getTeamForUser } from '@/lib/db/queries';

export async function DELETE(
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

        // Verify ownership and delete
        // Because of cascade deletes on foreign keys, this will also delete triggers, audiences, sequences, subscribers, and scheduled messages.
        const deleted = await db.delete(dripCampaigns)
            .where(and(
                eq(dripCampaigns.id, campaignId),
                eq(dripCampaigns.teamId, team.id)
            ))
            .returning();

        if (!deleted.length) {
            return NextResponse.json({ error: 'Campaign not found or unauthorized' }, { status: 404 });
        }

        return NextResponse.json({ success: true, message: 'Drip campaign deleted' });
    } catch (error: any) {
        console.error('[DRIP_DELETE_ERROR]', error);
        return NextResponse.json({ error: 'Failed to delete drip campaign' }, { status: 500 });
    }
}

export async function PATCH(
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
        const newStatus = body.status;

        if (newStatus !== 'active' && newStatus !== 'paused') {
            return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
        }

        const updated = await db.update(dripCampaigns)
            .set({ status: newStatus, updatedAt: new Date() })
            .where(and(
                eq(dripCampaigns.id, campaignId),
                eq(dripCampaigns.teamId, team.id)
            ))
            .returning();

        if (!updated.length) {
            return NextResponse.json({ error: 'Campaign not found or unauthorized' }, { status: 404 });
        }

        return NextResponse.json({ success: true, campaign: updated[0] });
    } catch (error: any) {
        console.error('[DRIP_PATCH_ERROR]', error);
        return NextResponse.json({ error: 'Failed to update drip campaign' }, { status: 500 });
    }
}
