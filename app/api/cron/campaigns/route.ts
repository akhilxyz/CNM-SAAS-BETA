import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { campaigns } from '@/lib/db/schema';
import { eq, or, and, lte, isNotNull, lt } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const secret = searchParams.get('secret');

        if (secret !== process.env.CRON_SECRET) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const now = new Date();

        // --- Reset stuck PROCESSING campaigns (stuck > 10 minutes) ---
        const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000);
        const stuckCampaigns = await db.query.campaigns.findMany({
            where: and(
                eq(campaigns.status, 'PROCESSING'),
                lt(campaigns.createdAt, tenMinutesAgo) // Approximate: reset campaigns created > 10min ago still in PROCESSING
            )
        });

        for (const stuck of stuckCampaigns) {
            await db.update(campaigns).set({ status: 'DRAFT' }).where(eq(campaigns.id, stuck.id));
            console.log(`[CRON] Reset stuck campaign #${stuck.id} from PROCESSING → DRAFT`);
        }

        // --- Find campaigns due to run ---
        const pendingCampaigns = await db.query.campaigns.findMany({
            where: and(
                or(eq(campaigns.status, 'DRAFT'), eq(campaigns.status, 'PENDING')),
                isNotNull(campaigns.scheduledAt),
                lte(campaigns.scheduledAt, now)
            )
        });

        if (pendingCampaigns.length === 0) {
            return NextResponse.json({ message: 'No scheduled campaigns to run', stuckReset: stuckCampaigns.length });
        }

        const results: any[] = [];
        const host = request.headers.get('host') || 'localhost:3000';
        const protocol = request.headers.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
        const baseUrl = process.env.BASE_URL || `${protocol}://${host}`;

        const fetchPromises = pendingCampaigns.map(async (campaign) => {
            console.log(`[CRON] Triggered campaign #${campaign.id} — "${campaign.name}"`);
            try {
                const response = await fetch(`${baseUrl}/api/campaigns/send`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        campaignId: campaign.id,
                        cronSecret: process.env.CRON_SECRET
                    })
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status} - ${await response.text().catch(() => '')}`);
                }

                results.push({ id: campaign.id, name: campaign.name, status: 'triggered' });
            } catch (err: any) {
                console.error(`[CRON] Failed to trigger campaign #${campaign.id}:`, err.message);
                results.push({ id: campaign.id, status: 'failed', error: err.message });
            }
        });

        // Await all fetches so the container request context doesn't close and kill the socket
        await Promise.allSettled(fetchPromises);

        return NextResponse.json({
            message: `Processed ${pendingCampaigns.length} scheduled campaign(s)`,
            stuckReset: stuckCampaigns.length,
            results
        });

    } catch (error: any) {
        console.error('[CRON] Execution Error:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
