import { db } from '../lib/db/drizzle';
import { dripCampaigns } from '../lib/db/schema';
import { desc } from 'drizzle-orm';

async function main() {
    const rows = await db.select({
        id: dripCampaigns.id,
        name: dripCampaigns.name,
        status: dripCampaigns.status,
        triggerConfig: dripCampaigns.triggerConfig,
    }).from(dripCampaigns).orderBy(desc(dripCampaigns.id)).limit(10);

    console.log(JSON.stringify(rows, null, 2));
    process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
