import { db } from './lib/db/drizzle';
import { eq, inArray, count } from 'drizzle-orm';
import { dripCampaignSubscribers, dripExecutionQueue } from './lib/db/schema';

async function test() {
    const stats = await db.select({
        campaignId: dripCampaignSubscribers.dripCampaignId,
        status: dripExecutionQueue.status,
        count: count(dripExecutionQueue.id)
    })
    .from(dripExecutionQueue)
    .innerJoin(dripCampaignSubscribers, eq(dripExecutionQueue.subscriberId, dripCampaignSubscribers.id))
    .groupBy(dripCampaignSubscribers.dripCampaignId, dripExecutionQueue.status);

    console.log(stats);
    process.exit(0);
}
test();
