import { db } from '../lib/db/drizzle';
import { dripCampaigns, dripCampaignSubscribers } from '../lib/db/schema';
import { eq, and } from 'drizzle-orm';

async function main() {
    // Allow re-entry after 0 days means "never" — set to 1 so same contact can re-enter after 1 day
    // For testing: delete the existing completed subscriber record for contactId=10, campaignId=31
    // so the same phone can be re-enrolled immediately
    const deleted = await db.delete(dripCampaignSubscribers)
        .where(and(
            eq(dripCampaignSubscribers.dripCampaignId, 31),
            eq(dripCampaignSubscribers.contactId, 10),
        ))
        .returning();

    console.log('Deleted subscriber records:', deleted.length);

    // Also set reEntryDays = 1 so future re-tests work after 1 day
    await db.update(dripCampaigns)
        .set({ reEntryDays: 1 })
        .where(eq(dripCampaigns.id, 31));

    console.log('Campaign 31 reEntryDays set to 1');
    process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
