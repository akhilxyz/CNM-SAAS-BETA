import { NextResponse, NextRequest } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { contacts, contactTags } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { triggerDripCampaignsForTag } from '@/lib/drip/drip-triggers';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const team = await getTeamForUser();
    if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await params;
    const contactId = parseInt(id);
    const body = await request.json();

    const { name, notes, assignedUserId, funnelStageId, tagIds, showTimeInStage } = body;

    const newlyAddedTags = await db.transaction(async (tx) => {
      const updateData: any = { updatedAt: new Date() };

      if (name !== undefined) updateData.name = name;
      if (notes !== undefined) updateData.notes = notes;
      if (assignedUserId !== undefined) updateData.assignedUserId = assignedUserId ? parseInt(assignedUserId) : null;
      if (funnelStageId !== undefined) updateData.funnelStageId = funnelStageId ? parseInt(funnelStageId) : null;
      if (showTimeInStage !== undefined) updateData.showTimeInStage = showTimeInStage;
      if (body.isBlocked !== undefined) updateData.isBlocked = body.isBlocked;

      await tx.update(contacts)
        .set(updateData)
        .where(and(eq(contacts.id, contactId), eq(contacts.teamId, team.id)));

      let addedTags: number[] = [];

      if (tagIds) {
        // Find existing tags to determine which ones are newly added
        const existingTags = await tx.query.contactTags.findMany({
          where: eq(contactTags.contactId, contactId)
        });
        const existingTagIds = existingTags.map(ct => ct.tagId);

        await tx.delete(contactTags).where(eq(contactTags.contactId, contactId));

        if (tagIds.length > 0) {
          const newTags = tagIds.map((tId: number) => ({
            contactId,
            tagId: tId
          }));
          await tx.insert(contactTags).values(newTags);
        }

        // Only trigger drip campaigns for tags that were newly added
        addedTags = tagIds.filter((id: number) => !existingTagIds.includes(id));
      }

      return addedTags;
    });

    // Fire drip campaigns outside the transaction
    if (newlyAddedTags && newlyAddedTags.length > 0) {
      for (const tId of newlyAddedTags) {
        triggerDripCampaignsForTag(team.id, contactId, tId).catch(console.error);
      }
    }

    return NextResponse.json({ success: true });

  } catch (error: any) {
    return NextResponse.json({ error: 'Error updating contact' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const team = await getTeamForUser();
    if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const contactId = parseInt(id);
    const deleted = await db.delete(contacts)
      .where(and(eq(contacts.id, contactId), eq(contacts.teamId, team.id)))
      .returning();
    if (!deleted.length) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: 'Error deleting contact' }, { status: 500 });
  }
}