import { db } from '../lib/db/drizzle';
import { dripCampaignSubscribers, contacts, chats } from '../lib/db/schema';
import { desc, eq } from 'drizzle-orm';

async function main() {
    // Latest 5 subscribers for campaign 31
    const subs = await db.query.dripCampaignSubscribers.findMany({
        where: eq(dripCampaignSubscribers.dripCampaignId, 31),
        orderBy: [desc(dripCampaignSubscribers.startedAt)],
        limit: 5,
        with: {
            contact: {
                with: {
                    chat: { columns: { remoteJid: true, name: true } },
                },
            },
        },
    });

    console.log(JSON.stringify(subs, null, 2));
    process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
