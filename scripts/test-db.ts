import { db } from '@/lib/db/drizzle';
import { users, teamMembers, teams } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

async function main() {
    const allUsers = await db.select().from(users);
    console.log(`Total users: ${allUsers.length}`);

    for (const u of allUsers) {
        const tm = await db.select().from(teamMembers).where(eq(teamMembers.userId, u.id));
        console.log(`User ${u.id} - ${u.email} - role: ${u.role} - Teams: ${tm.length}`);
    }
}

main().catch(console.error).then(() => process.exit(0));
