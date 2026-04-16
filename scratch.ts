import { db } from './lib/db/drizzle';
import { contacts, chats, dripCampaignSubscribers, dripCampaigns, dripMessageLogs } from './lib/db/schema';
import { eq } from 'drizzle-orm';

async function main() {
    const chat = await db.query.chats.findFirst({
        where: eq(chats.remoteJid, "918278815527@s.whatsapp.net"),
        with: {
            contact: true
        }
    });
    console.log("Chat:", chat);
    if (!chat || !chat.contact) return;
    
    const subs = await db.query.dripCampaignSubscribers.findMany({
        where: eq(dripCampaignSubscribers.contactId, (chat.contact as any).id),
        with: {
            dripCampaign: true
        }
    });
    console.log("Subs:", subs);

    const logs = await db.query.dripMessageLogs.findMany({
        where: eq(dripMessageLogs.subscriberId, subs[0]?.id)
    });
    console.log("Logs:", logs);
    
    process.exit(0);
}
main().catch(console.error);
