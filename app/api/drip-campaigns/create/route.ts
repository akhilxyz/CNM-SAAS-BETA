import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { dripCampaigns, teams } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

const createSchema = z.object({
    name: z.string().min(1, 'Campaign name is required'),
    instanceId: z.union([z.string(), z.number()]).transform(v => parseInt(String(v))),
    type: z.enum(['schedule', 'event']).default('event'),
    triggerConfig: z.object({
        type: z.enum(['tag_added', 'contact_created', 'manual', 'razorpay', 'webhook', 'specific_date', 'google_sheets']),
        tagId: z.number().optional(),
        razorpayEvent: z.string().optional(),
        webhookToken: z.string().optional(),
        sheetId: z.string().optional(),
        triggerColumn: z.string().optional(),
        scheduledAt: z.string().optional(),
        audienceMode: z.enum(['all', 'tags']).optional(),
        audienceTagIds: z.array(z.number()).optional(),
    }).optional(),
    goalConfig: z.object({
        type: z.enum(['tag_added', 'razorpay_payment', 'none']),
        tagId: z.number().optional(),
        razorpayEvent: z.string().optional(),
        action: z.enum(['stop', 'jump']).default('stop'),
        jumpNodeId: z.string().optional(),
    }).optional(),
    timezone: z.string().default('UTC'),
    rateLimitPerMin: z.number().int().min(1).max(200).default(20),
    timeWindowStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    timeWindowEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    reEntryDays: z.number().int().min(0).default(0),
});

export async function POST(request: NextRequest) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const body = await request.json();
        const parsed = createSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        }

        // Feature flag check
        const teamRow = await db.query.teams.findFirst({
            where: eq(teams.id, team.id),
            with: { plan: true },
        });
        if (!teamRow?.plan?.isDripCampaignsEnabled) {
            return NextResponse.json({ error: 'Drip Campaigns are not enabled on your plan' }, { status: 403 });
        }

        const data = parsed.data;
        const [newCampaign] = await db.insert(dripCampaigns).values({
            teamId: team.id,
            instanceId: data.instanceId,
            name: data.name,
            type: data.type,
            status: 'draft',
            triggerConfig: data.triggerConfig ?? { type: 'manual' },
            goalConfig: data.goalConfig ?? { type: 'none', action: 'stop' },
            timezone: data.timezone,
            rateLimitPerMin: data.rateLimitPerMin,
            timeWindowStart: data.timeWindowStart ?? null,
            timeWindowEnd: data.timeWindowEnd ?? null,
            reEntryDays: data.reEntryDays,
            flowData: { nodes: [], edges: [] },
        }).returning();

        return NextResponse.json({
            success: true,
            campaignId: newCampaign.id,
            message: 'Campaign created successfully',
        });

    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Internal server error';
        console.error('[DRIP CREATE]', msg);
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
