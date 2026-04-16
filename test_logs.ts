import { db } from './lib/db/drizzle';
import { dripMessageLogs } from './lib/db/schema';
import { desc } from 'drizzle-orm';

async function check() {
    const logs = await db.query.dripMessageLogs.findMany({
        orderBy: [desc(dripMessageLogs.sentAt)],
        limit: 5,
    });
    console.log(JSON.stringify(logs, null, 2));
    process.exit(0);
}
check();
