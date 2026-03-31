import { db } from '@/lib/db/drizzle';
import { users, teamMembers, teams } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

async function main() {
    const allUsers = await db.select().from(users);

    for (const u of allUsers) {
        const tm = await db.select().from(teamMembers).where(eq(teamMembers.userId, u.id));
        if (tm.length === 0) {
            console.log(`User ${u.id} (${u.email}, role: ${u.role}) has NO TEAM.`);
        } else {
            console.log(`User ${u.id} (${u.email}, role: ${u.role}) is in team ${tm[0].teamId}.`);
        }
    }

    // Let's also check if there are teams that don't have owners?
    const allTeams = await db.select().from(teams);
    console.log(`\nTotal Teams: ${allTeams.length}`);
    for (const t of allTeams) {
        console.log(`Team ${t.id}: ${t.name}`);
    }
}

main().catch(console.error).then(() => process.exit(0));
