import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { eq, and, inArray, count } from 'drizzle-orm';
import { dripCampaigns, dripCampaignSubscribers, contacts, contactTags } from '@/lib/db/schema';
import { enrollContact } from '@/lib/drip-scheduler';
import { z } from 'zod';

const enrollSchema = z.object({
    mode: z.enum(['all', 'tags', 'contacts']),
    tagIds: z.array(z.number()).optional(),
    contactIds: z.array(z.number()).optional(),
});

export async function POST(
    request: NextRequest,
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
        if (campaign.status !== 'active') {
            return NextResponse.json({ error: 'Campaign must be active to enroll contacts' }, { status: 400 });
        }

        const body = await request.json();
        const parsed = enrollSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        }

        const { mode, tagIds, contactIds } = parsed.data;

        // Build contact ID list
        let targetContactIds: number[] = [];

        if (mode === 'all') {
            const allContacts = await db.query.contacts.findMany({
                where: eq(contacts.teamId, team.id),
                columns: { id: true },
            });
            targetContactIds = allContacts.map(c => c.id);
        } else if (mode === 'tags' && tagIds?.length) {
            const taggedContacts = await db.query.contactTags.findMany({
                where: inArray(contactTags.tagId, tagIds),
                columns: { contactId: true },
            });
            targetContactIds = [...new Set(taggedContacts.map(t => t.contactId))];
        } else if (mode === 'contacts' && contactIds?.length) {
            targetContactIds = contactIds;
        }

        if (targetContactIds.length === 0) {
            return NextResponse.json({ success: true, enrolled: 0, skipped: 0 });
        }

        let enrolled = 0;
        let skipped = 0;

        for (const contactId of targetContactIds) {
            const result = await enrollContact(campaignId, contactId, 'manual');
            if (result.enrolled) enrolled++;
            else skipped++;
        }

        return NextResponse.json({ success: true, enrolled, skipped });

    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Internal server error';
        console.error('[DRIP ENROLL]', msg);
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
