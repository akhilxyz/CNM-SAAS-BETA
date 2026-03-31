import { db } from './drizzle';
import { users, teams, teamMembers, plans } from './schema';
import { hashPassword } from '@/lib/auth/session';


import { eq } from 'drizzle-orm';

async function seed() {
  const email = 'test@test.com';
  const password = 'admin123';
  const passwordHash = await hashPassword(password);

  console.log('Seeding database...');

  // 1. Create or Get User
  let user = await db.query.users.findFirst({
    where: eq(users.email, email),
  });

  if (!user) {
    const [newUser] = await db
      .insert(users)
      .values([
        {
          email: email,
          passwordHash: passwordHash,
          role: "superadmin",
        },
      ])
      .returning();
    user = newUser;
    console.log('Initial Admin user created.');
  } else {
    console.log('Admin user already exists.');
  }

  // 2. Create or Get Free Plan
  let plan = await db.query.plans.findFirst({
    where: eq(plans.name, 'Free'),
  });

  if (!plan) {
    const [newPlan] = await db
      .insert(plans)
      .values({
        name: 'Free',
        stripeProductId: 'prod_free',
        stripePriceId: 'price_1SxlyDA6iw7j8Gnp217D1aQF',
        amount: 0,
      })
      .returning();
    plan = newPlan;
    console.log('Free plan created.');
  } else {
    console.log('Free plan already exists.');
  }

  // 3. Create or Get Team with Plan
  let team = await db.query.teams.findFirst({
    where: eq(teams.name, 'Admin Team'),
  });

  if (!team) {
    const [newTeam] = await db
      .insert(teams)
      .values({
        name: 'Admin Team',
        planId: plan.id,
        subscriptionStatus: 'active',
      })
      .returning();
    team = newTeam;
    console.log('Admin team created.');
  } else {
    console.log('Admin team already exists.');
  }

  // 4. Link User to Team (Check if link exists)
  const existingMember = await db.query.teamMembers.findFirst({
    where: (teamMembers, { and, eq }) =>
      and(
        eq(teamMembers.teamId, team!.id),
        eq(teamMembers.userId, user!.id)
      ),
  });

  if (!existingMember) {
    await db.insert(teamMembers).values({
      teamId: team.id,
      userId: user.id,
      role: 'owner',
    });
    console.log('Admin team linked to user.');
  } else {
    console.log('User is already a member of the Admin team.');
  }

  // 5. Create or Get Gold Plan
  let goldPlan = await db.query.plans.findFirst({
    where: eq(plans.name, 'Gold'),
  });

  if (!goldPlan) {
    const [newGoldPlan] = await db
      .insert(plans)
      .values({
        name: 'Gold',
        description: 'Gold plan with 150 MB storage',
        stripeProductId: 'prod_gold',
        stripePriceId: 'price_gold',
        amount: 999,
        maxUsers: 5,
        maxContacts: 5000,
        maxInstances: 3,
        isAiEnabled: true,
        isFlowBuilderEnabled: true,
        isCampaignsEnabled: true,
        isTemplatesEnabled: true,
        maxStorageMb: 150,
      })
      .returning();
    goldPlan = newGoldPlan;
    console.log('Gold plan created with 150 MB storage.');
  } else {
    console.log('Gold plan already exists.');
  }

  console.log('Seed process completed successfully.');
}

seed()
  .catch((error) => {
    console.error('Seed process failed:', error);
    process.exit(1);
  })
  .finally(() => {
    console.log('Seed process finished. Exiting...');
    process.exit(0);
  });