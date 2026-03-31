import { db } from '@/lib/db/drizzle';
import { users, teams, activityLogs, plans, evolutionInstances, campaigns, automations, messages, aiSessions, chats, teamMembers, contacts } from '@/lib/db/schema';
import { count, eq, desc, sql, and, gte, lt, ne } from 'drizzle-orm';

// --- Dashboard Queries ---

export async function getAdminStats() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const [userCount] = await db.select({ count: count() }).from(users);
  const [teamCount] = await db.select({ count: count() }).from(teams);
  const [activeSubs] = await db
    .select({ count: count() })
    .from(teams)
    .where(eq(teams.subscriptionStatus, 'active'));

  const [expiredSubs] = await db
    .select({ count: count() })
    .from(teams)
    .where(
      and(
        ne(teams.subscriptionStatus, 'active'),
        sql`${teams.subscriptionStatus} IS NOT NULL`
      )
    );

  const [instanceCount] = await db.select({ count: count() }).from(evolutionInstances);

  const [campaignsTodayCount] = await db
    .select({ count: count() })
    .from(campaigns)
    .where(
      and(
        gte(campaigns.createdAt, today),
        lt(campaigns.createdAt, tomorrow)
      )
    );

  const [automationCount] = await db.select({ count: count() }).from(automations);

  const [aiConvCount] = await db
    .select({ count: count() })
    .from(messages)
    .where(eq(messages.isAi, true));

  return {
    users: userCount.count,
    teams: teamCount.count,
    activeSubscriptions: activeSubs.count,
    expiredSubscriptions: expiredSubs.count,
    whatsappInstances: instanceCount.count,
    campaignsSentToday: campaignsTodayCount.count,
    automationFlows: automationCount.count,
    aiConversations: aiConvCount.count,
  };
}

export async function getDailyGrowth() {
  // Returns user + team counts per day for the last 7 days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const userGrowth = await db
    .select({
      date: sql<string>`DATE(${users.createdAt})`,
      count: count(),
    })
    .from(users)
    .where(gte(users.createdAt, sevenDaysAgo))
    .groupBy(sql`DATE(${users.createdAt})`)
    .orderBy(sql`DATE(${users.createdAt})`);

  const teamGrowth = await db
    .select({
      date: sql<string>`DATE(${teams.createdAt})`,
      count: count(),
    })
    .from(teams)
    .where(gte(teams.createdAt, sevenDaysAgo))
    .groupBy(sql`DATE(${teams.createdAt})`)
    .orderBy(sql`DATE(${teams.createdAt})`);

  return { userGrowth, teamGrowth };
}

export async function getWeeklyGrowth() {
  // Returns counts per week for last 8 weeks
  const eightWeeksAgo = new Date();
  eightWeeksAgo.setDate(eightWeeksAgo.getDate() - 56);
  eightWeeksAgo.setHours(0, 0, 0, 0);

  const userGrowth = await db
    .select({
      week: sql<string>`TO_CHAR(DATE_TRUNC('week', ${users.createdAt}), 'YYYY-MM-DD')`,
      count: count(),
    })
    .from(users)
    .where(gte(users.createdAt, eightWeeksAgo))
    .groupBy(sql`DATE_TRUNC('week', ${users.createdAt})`)
    .orderBy(sql`DATE_TRUNC('week', ${users.createdAt})`);

  const teamGrowth = await db
    .select({
      week: sql<string>`TO_CHAR(DATE_TRUNC('week', ${teams.createdAt}), 'YYYY-MM-DD')`,
      count: count(),
    })
    .from(teams)
    .where(gte(teams.createdAt, eightWeeksAgo))
    .groupBy(sql`DATE_TRUNC('week', ${teams.createdAt})`)
    .orderBy(sql`DATE_TRUNC('week', ${teams.createdAt})`);

  return { userGrowth, teamGrowth };
}

export async function getAllUsers() {
  return await db.select().from(users).orderBy(desc(users.createdAt)).limit(100);
}

export async function getAllUsersWithStats() {
  // Get all users with their team membership and plan info
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      whatsappNumber: users.whatsappNumber,
      role: users.role,
      createdAt: users.createdAt,
      deletedAt: users.deletedAt,
      teamId: teams.id,
      teamName: teams.name,
      planName: plans.name,
      planId: teams.planId,
      subscriptionStatus: teams.subscriptionStatus,
      memberRole: teamMembers.role,
    })
    .from(users)
    .leftJoin(teamMembers, eq(teamMembers.userId, users.id))
    .leftJoin(teams, eq(teams.id, teamMembers.teamId))
    .leftJoin(plans, eq(plans.id, teams.planId))
    .orderBy(desc(users.createdAt))
    .limit(500);

  // Collapse duplicate users (user may be in multiple teams — take first row per user)
  const userMap = new Map<number, typeof rows[0] & { teams: { id: number; name: string; plan: string | null; status: string | null; memberRole: string }[] }>();
  for (const row of rows) {
    if (!userMap.has(row.id)) {
      userMap.set(row.id, { ...row, teams: [] });
    }
    if (row.teamId) {
      userMap.get(row.id)!.teams.push({
        id: row.teamId,
        name: row.teamName!,
        plan: row.planName ?? null,
        status: row.subscriptionStatus ?? null,
        memberRole: row.memberRole ?? '',
      });
    }
  }

  return Array.from(userMap.values());
}

export type UserWithStats = Awaited<ReturnType<typeof getAllUsersWithStats>>[number];
export async function getAllTeams() {
  return await db
    .select({
      id: teams.id,
      name: teams.name,
      planName: plans.name,
      subscriptionStatus: teams.subscriptionStatus,
      createdAt: teams.createdAt,
      popupAds: teams.popupAds,
      block: teams.block,
      memberCount: count(users.id),
    })
    .from(teams)
    .leftJoin(plans, eq(teams.planId, plans.id))
    .leftJoin(users, sql`${teams.id} = (SELECT team_id FROM team_members WHERE user_id = ${users.id} LIMIT 1)`)
    .groupBy(teams.id, plans.id)
    .orderBy(desc(teams.createdAt))
    .limit(100);
}

export async function getAllTeamsWithUsage() {
  // Main team rows with plan info
  const teamRows = await db
    .select({
      id: teams.id,
      name: teams.name,
      createdAt: teams.createdAt,
      planId: teams.planId,
      planName: plans.name,
      subscriptionStatus: teams.subscriptionStatus,
      isCanceled: teams.isCanceled,
      popupAds: teams.popupAds,
      block: teams.block,
      trialEndsAt: teams.trialEndsAt,
      storageLimitMb: teams.storageLimitMb,
      storageUsedMb: teams.storageUsedMb,
    })
    .from(teams)
    .leftJoin(plans, eq(plans.id, teams.planId))
    .orderBy(desc(teams.createdAt))
    .limit(200);

  const teamIds = teamRows.map(t => t.id);
  if (teamIds.length === 0) return [];

  // Members (with user info) per team
  const memberRows = await db
    .select({
      teamId: teamMembers.teamId,
      userId: users.id,
      userName: users.name,
      userEmail: users.email,
      memberRole: teamMembers.role,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(sql`${teamMembers.teamId} = ANY(ARRAY[${sql.join(teamIds.map(id => sql`${id}`), sql`, `)}]::int[])`);

  // Instance count per team
  const instanceRows = await db
    .select({ teamId: evolutionInstances.teamId, count: count() })
    .from(evolutionInstances)
    .where(sql`${evolutionInstances.teamId} = ANY(ARRAY[${sql.join(teamIds.map(id => sql`${id}`), sql`, `)}]::int[])`)
    .groupBy(evolutionInstances.teamId);

  // Campaign count per team
  const campaignRows = await db
    .select({ teamId: campaigns.teamId, count: count() })
    .from(campaigns)
    .where(sql`${campaigns.teamId} = ANY(ARRAY[${sql.join(teamIds.map(id => sql`${id}`), sql`, `)}]::int[])`)
    .groupBy(campaigns.teamId);

  // Contact count per team
  const contactRows = await db
    .select({ teamId: contacts.teamId, count: count() })
    .from(contacts)
    .where(sql`${contacts.teamId} = ANY(ARRAY[${sql.join(teamIds.map(id => sql`${id}`), sql`, `)}]::int[])`)
    .groupBy(contacts.teamId);

  // Build maps
  const membersMap = new Map<number, typeof memberRows>();
  for (const m of memberRows) {
    if (!membersMap.has(m.teamId)) membersMap.set(m.teamId, []);
    membersMap.get(m.teamId)!.push(m);
  }
  const instanceMap = new Map(instanceRows.map(r => [r.teamId, r.count]));
  const campaignMap = new Map(campaignRows.map(r => [r.teamId, r.count]));
  const contactMap = new Map(contactRows.map(r => [r.teamId, r.count]));

  return teamRows.map(t => ({
    ...t,
    members: membersMap.get(t.id) ?? [],
    instanceCount: instanceMap.get(t.id) ?? 0,
    campaignCount: campaignMap.get(t.id) ?? 0,
    contactCount: contactMap.get(t.id) ?? 0,
  }));
}

export type TeamWithUsage = Awaited<ReturnType<typeof getAllTeamsWithUsage>>[number];
export async function getTeamById(id: number) {
  const result = await db
    .select({
      id: teams.id,
      name: teams.name,
      planId: teams.planId,
      planName: plans.name,
      subscriptionStatus: teams.subscriptionStatus,
      popupAds: teams.popupAds,
      block: teams.block,
    })
    .from(teams)
    .leftJoin(plans, eq(teams.planId, plans.id))
    .where(eq(teams.id, id));

  return result[0] || null;
}

export async function getRecentActivity() {
  return await db
    .select({
      id: activityLogs.id,
      action: activityLogs.action,
      timestamp: activityLogs.timestamp,
      user: users.email,
      teamId: activityLogs.teamId,
    })
    .from(activityLogs)
    .leftJoin(users, eq(activityLogs.userId, users.id))
    .orderBy(desc(activityLogs.timestamp))
    .limit(20);
}

// --- Plans Queries (Novas) ---

export async function getAllPlans() {
  return await db.select().from(plans).orderBy(desc(plans.createdAt));
}

export async function getPlanById(id: number) {
  const result = await db.select().from(plans).where(eq(plans.id, id));
  return result[0] || null;
}

// --- Billing Queries ---

export async function getAllSubscriptions() {
  const rows = await db
    .select({
      teamId: teams.id,
      teamName: teams.name,
      planId: teams.planId,
      planName: plans.name,
      planAmount: plans.amount,
      planInterval: plans.interval,
      subscriptionStatus: teams.subscriptionStatus,
      isCanceled: teams.isCanceled,
      trialEndsAt: teams.trialEndsAt,
      stripeCustomerId: teams.stripeCustomerId,
      stripeSubscriptionId: teams.stripeSubscriptionId,
      razorpaySubscriptionId: teams.razorpaySubscriptionId,
      createdAt: teams.createdAt,
      updatedAt: teams.updatedAt,
    })
    .from(teams)
    .leftJoin(plans, eq(plans.id, teams.planId))
    .orderBy(desc(teams.updatedAt));

  // Get owner info per team
  const teamIds = rows.map(r => r.teamId);
  const ownerRows = teamIds.length > 0
    ? await db
      .select({ teamId: teamMembers.teamId, userName: users.name, userEmail: users.email })
      .from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .where(
        sql`${teamMembers.teamId} = ANY(ARRAY[${sql.join(teamIds.map(id => sql`${id}`), sql`, `)}]::int[])
          AND ${teamMembers.role} = 'owner'`
      )
    : [];

  const ownerMap = new Map(ownerRows.map(o => [o.teamId, o]));

  return rows.map(r => ({
    ...r,
    ownerName: ownerMap.get(r.teamId)?.userName ?? null,
    ownerEmail: ownerMap.get(r.teamId)?.userEmail ?? null,
  }));
}

export type SubscriptionRow = Awaited<ReturnType<typeof getAllSubscriptions>>[number];

export async function getBillingStats() {
  const [active] = await db.select({ count: count() }).from(teams).where(eq(teams.subscriptionStatus, 'active'));
  const [trialing] = await db.select({ count: count() }).from(teams).where(eq(teams.subscriptionStatus, 'trialing'));
  const [canceled] = await db.select({ count: count() }).from(teams).where(eq(teams.isCanceled, true));
  const [total] = await db.select({ count: count() }).from(teams);

  // MRR: sum of plan amounts for active teams (normalized to monthly)
  const activePlanRows = await db
    .select({ amount: plans.amount, interval: plans.interval, teamCount: count() })
    .from(teams)
    .innerJoin(plans, eq(plans.id, teams.planId))
    .where(eq(teams.subscriptionStatus, 'active'))
    .groupBy(plans.id);

  let mrr = 0;
  let totalRevenue = 0;
  for (const row of activePlanRows) {
    const monthly = row.interval === 'year' ? row.amount / 12 : row.amount;
    mrr += monthly * row.teamCount;
    totalRevenue += row.amount * row.teamCount;
  }

  return {
    active: active.count,
    trialing: trialing.count,
    canceled: canceled.count,
    total: total.count,
    mrr: Math.round(mrr), // in cents
    totalRevenue: Math.round(totalRevenue), // in cents
  };
}

// --- WhatsApp API Management Queries ---

export async function getAllWAInstances() {
  const rows = await db
    .select({
      id: evolutionInstances.id,
      teamId: evolutionInstances.teamId,
      teamName: teams.name,
      instanceName: evolutionInstances.instanceName,
      instanceNumber: evolutionInstances.instanceNumber,
      evolutionInstanceId: evolutionInstances.evolutionInstanceId,
      integration: evolutionInstances.integration,
      metaPhoneNumberId: evolutionInstances.metaPhoneNumberId,
      metaBusinessId: evolutionInstances.metaBusinessId,
      createdAt: evolutionInstances.createdAt,
      updatedAt: evolutionInstances.updatedAt,
    })
    .from(evolutionInstances)
    .leftJoin(teams, eq(teams.id, evolutionInstances.teamId))
    .orderBy(desc(evolutionInstances.createdAt));

  const instanceIds = rows.map(r => r.id);

  // Message count per instance
  let msgMap = new Map<number, number>();
  if (instanceIds.length > 0) {
    const msgCounts = await db
      .select({ instanceId: chats.instanceId, cnt: count() })
      .from(chats)
      .where(sql`${chats.instanceId} = ANY(ARRAY[${sql.join(instanceIds.map(id => sql`${id}`), sql`, `)}]::int[])`)
      .groupBy(chats.instanceId);
    msgCounts.forEach(r => r.instanceId && msgMap.set(r.instanceId, r.cnt));
  }

  // Campaign count per instance
  let campMap = new Map<number, number>();
  if (instanceIds.length > 0) {
    const campCounts = await db
      .select({ instanceId: campaigns.instanceId, cnt: count() })
      .from(campaigns)
      .where(sql`${campaigns.instanceId} = ANY(ARRAY[${sql.join(instanceIds.map(id => sql`${id}`), sql`, `)}]::int[])`)
      .groupBy(campaigns.instanceId);
    campCounts.forEach(r => r.instanceId && campMap.set(r.instanceId, r.cnt));
  }

  return rows.map(r => ({
    ...r,
    chatCount: msgMap.get(r.id) ?? 0,
    campaignCount: campMap.get(r.id) ?? 0,
  }));
}

export type WAInstance = Awaited<ReturnType<typeof getAllWAInstances>>[number];

export async function getWAStats() {
  const [total] = await db.select({ count: count() }).from(evolutionInstances);
  const [baileys] = await db.select({ count: count() }).from(evolutionInstances).where(eq(evolutionInstances.integration, 'WHATSAPP-BAILEYS'));
  const [withNumber] = await db.select({ count: count() }).from(evolutionInstances).where(sql`${evolutionInstances.instanceNumber} IS NOT NULL`);

  return {
    total: total.count,
    baileys: baileys.count,
    meta: total.count - baileys.count,
    withNumber: withNumber.count,
    unconnected: total.count - withNumber.count,
  };
}