import { db } from '@/lib/db/drizzle';
import { users, teams, teamMembers, activityLogs, ActivityType } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { hashPassword } from '@/lib/auth/session';
import { sendAdminCredentialsEmail } from '@/lib/email';
import crypto from 'crypto';

export async function handlePlanUpgrade(userId: number, teamId: number) {
    console.log(`[UpgradeLogic] Processing upgrade for User ${userId}, Team ${teamId}`);

    // 1. Check if Team has an Owner
    const existingOwner = await db.query.teamMembers.findFirst({
        where: and(
            eq(teamMembers.teamId, teamId),
            eq(teamMembers.role, 'owner')
        )
    });

    if (existingOwner) {
        console.log(`[UpgradeLogic] Team ${teamId} already has an owner. Skipping promotion.`);
        return;
    }

    // 2. Promote current user to Owner (Team Level)
    console.log(`[UpgradeLogic] Promoting User ${userId} to Owner of Team ${teamId}`);
    await db.update(teamMembers)
        .set({ role: 'owner' })
        .where(and(
            eq(teamMembers.userId, userId),
            eq(teamMembers.teamId, teamId)
        ));

    // 3. Create Admin Account
    const user = await db.query.users.findFirst({
        where: eq(users.id, userId)
    });

    if (!user) {
        console.error(`[UpgradeLogic] User ${userId} not found.`);
        return;
    }

    const localPart = user.email.split('@')[0];
    const newAdminEmail = `${localPart}@admin.com`;

    // Check if admin user already exists
    const existingAdmin = await db.query.users.findFirst({
        where: eq(users.email, newAdminEmail)
    });

    if (existingAdmin) {
        console.log(`[UpgradeLogic] Admin account ${newAdminEmail} already exists. Skipping creation.`);
        return;
    }

    const tempPassword = crypto.randomBytes(8).toString('hex');
    const passwordHash = await hashPassword(tempPassword);

    console.log(`[UpgradeLogic] Creating Admin Account: ${newAdminEmail}`);
    const [newAdminUser] = await db.insert(users).values({
        name: `${user.name} (Admin)`,
        email: newAdminEmail,
        passwordHash: passwordHash,
        role: 'superadmin', // Global Admin
    }).returning();

    // 4. Add Admin to Team (as Member)
    // "Link Owner and Admin accounts to the same workspace."
    await db.insert(teamMembers).values({
        userId: newAdminUser.id,
        teamId: teamId,
        role: 'member'
    });

    // 5. Log Activity
    await db.insert(activityLogs).values({
        teamId,
        userId: userId, // Log against the original user
        action: 'PLAN_UPGRADED_AND_ADMIN_CREATED',
        ipAddress: 'stripe-webhook'
    });

    // 6. Send Email to ORIGINAL user
    const loginUrl = `${process.env.BASE_URL}/superadmin`;
    await sendAdminCredentialsEmail(user.email, newAdminEmail, tempPassword, loginUrl);

    console.log(`[UpgradeLogic] Upgrade complete. Admin credentials sent to ${user.email}.`);
}
