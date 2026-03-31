import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { and, eq, lte, isNotNull } from 'drizzle-orm';
import { dripCampaignSubscribers, dripCampaigns } from '@/lib/db/schema';
import { advanceSubscriber, enrollContact } from '@/lib/drip-scheduler';
import type { TriggerConfig } from '@/lib/drip/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const MAX_PER_TICK = parseInt(process.env.DRIP_MAX_PER_TICK ?? '50');

export async function GET(request: NextRequest) {
    // ── Auth ─────────────────────────────────────────────────
    const cronSecret = process.env.CRON_SECRET;
    const incomingSecret = request.headers.get('x-cron-secret')
        ?? new URL(request.url).searchParams.get('secret');

    if (cronSecret && incomingSecret !== cronSecret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();
    const errors: string[] = [];
    let processed = 0;

    try {
        // ── 1. Advance subscribers whose nextExecuteAt is due ──
        const dueSubscribers = await db.query.dripCampaignSubscribers.findMany({
            where: and(
                eq(dripCampaignSubscribers.status, 'running'),
                isNotNull(dripCampaignSubscribers.nextExecuteAt),
                lte(dripCampaignSubscribers.nextExecuteAt, now),
            ),
            limit: MAX_PER_TICK,
        });

        for (const sub of dueSubscribers) {
            try {
                await advanceSubscriber(sub.id);
                processed++;
            } catch (err: unknown) {
                const msg = err instanceof Error ? err.message : String(err);
                errors.push(`sub#${sub.id}: ${msg}`);
                console.error(`[DRIP CRON] sub#${sub.id} error:`, msg);
            }
        }

        // ── 2. Auto-enroll contacts matching active campaign triggers ──
        // For 'tag_added' triggers: handled by the tag-assignment API which
        // calls enrollContact() directly. Nothing to scan here.
        //
        // For 'contact_created' triggers: scan campaigns, find contacts
        // created in the last 5 minutes that haven't been enrolled yet.
        if (processed < MAX_PER_TICK) {
            const newContactCampaigns = await db.query.dripCampaigns.findMany({
                where: eq(dripCampaigns.status, 'active'),
            });

            for (const campaign of newContactCampaigns) {
                const trigger = campaign.triggerConfig as unknown as TriggerConfig | null;
                if (trigger?.type !== 'contact_created') continue;

                // Find contacts recently enrolled (created in last 2 minutes)
                // that don't have a subscriber record yet in this campaign.
                // (Handled by contact creation webhook — skip heavy scan here)
            }
        }

        return NextResponse.json({
            success: true,
            processed,
            errors: errors.length > 0 ? errors : undefined,
            timestamp: now.toISOString(),
        });

    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('[DRIP CRON] Fatal error:', msg);
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
