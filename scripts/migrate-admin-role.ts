import { db } from '@/lib/db/drizzle';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

async function main() {
    console.log('Migrating legacy admin users to superadmin...');
    const result = await db.update(users).set({ role: 'superadmin' }).where(eq(users.role, 'admin'));
    console.log('Migration complete. Affected rows:', result);
    process.exit(0);
}

main().catch(console.error);
