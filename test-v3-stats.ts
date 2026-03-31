import { db } from './lib/db/drizzle';
import { eq, count } from 'drizzle-orm';
import { dripCampaignSubscribers, dripMessageLogs } from './lib/db/schema';

async function test() {
    const messageStats = await db.select({
        campaignId: dripCampaignSubscribers.dripCampaignId,
        status: dripMessageLogs.status,
        count: count(dripMessageLogs.id)
    })
    .from(dripMessageLogs)
    .innerJoin(dripCampaignSubscribers, eq(dripMessageLogs.subscriberId, dripCampaignSubscribers.id))
    .groupBy(dripCampaignSubscribers.dripCampaignId, dripMessageLogs.status);

    const activeSubscribers = await db.select({
        campaignId: dripCampaignSubscribers.dripCampaignId,
        count: count(dripCampaignSubscribers.id)
    })
    .from(dripCampaignSubscribers)
    .where(eq(dripCampaignSubscribers.status, 'running'))
    .groupBy(dripCampaignSubscribers.dripCampaignId);

    console.log({ messageStats, activeSubscribers });
    process.exit(0);
}
test();
