import { db } from './lib/db/drizzle';
import { dripCampaigns } from './lib/db/schema';
import { eq } from 'drizzle-orm';

async function check() {
    const campaigns = await db.query.dripCampaigns.findMany({
        where: eq(dripCampaigns.status, 'active')
    });
    console.log(JSON.stringify(campaigns.map(c => ({ id: c.id, name: c.name, triggerConfig: c.triggerConfig })), null, 2));
    process.exit(0);
}
check();
