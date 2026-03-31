import { db } from '@/lib/db/drizzle';
import { users, teams, teamMembers } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { getFreePlan } from '@/lib/db/queries';

async function main() {
    console.log('Resolving missing teams for users...');
    const allUsers = await db.select().from(users);

    const freePlan = await getFreePlan();

    for (const u of allUsers) {
        const tm = await db.select().from(teamMembers).where(eq(teamMembers.userId, u.id));
        if (tm.length === 0) {
            console.log(`User ${u.id} (${u.email}) has NO TEAM. Creating one...`);
            const [newTeam] = await db.insert(teams).values({
                name: `${u.name || u.email}'s Team`,
                planId: freePlan?.id || null,
                subscriptionStatus: freePlan ? 'active' : null
            }).returning();

            await db.insert(teamMembers).values({
                userId: u.id,
                teamId: newTeam.id,
                role: 'owner'
            });
            console.log(`Assigned team ${newTeam.id} to user ${u.id}`);
        } else {
            console.log(`User ${u.id} (${u.email}) already has a team (${tm[0].teamId}).`);
        }
    }
    console.log('Done.');
}

main().catch(console.error).then(() => process.exit(0));
