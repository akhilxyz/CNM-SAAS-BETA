'use server';

import { db } from '@/lib/db/drizzle';
import { teams, plans } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { getUser } from '@/lib/db/queries';

async function verifyAdmin() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') throw new Error('Unauthorized');
    return user;
}

export type BillingActionResult = { success?: string; error?: string };

export async function changeSubscriptionPlan(
    teamId: number,
    planId: number
): Promise<BillingActionResult> {
    try {
        await verifyAdmin();

        const plan = await db.query.plans.findFirst({ where: eq(plans.id, planId) });
        if (!plan) return { error: 'Plan not found' };

        await db.update(teams).set({
            planId: plan.id,
            planName: plan.name,
            subscriptionStatus: 'active',
            isCanceled: false,
            updatedAt: new Date(),
        }).where(eq(teams.id, teamId));

        revalidatePath('/superadmin/billing');
        return { success: `Plan changed to ${plan.name}` };
    } catch (e: any) {
        return { error: e.message || 'Failed to change plan' };
    }
}

export async function cancelSubscription(teamId: number): Promise<BillingActionResult> {
    try {
        await verifyAdmin();

        await db.update(teams).set({
            isCanceled: true,
            subscriptionStatus: 'canceled',
            updatedAt: new Date(),
        }).where(eq(teams.id, teamId));

        revalidatePath('/superadmin/billing');
        return { success: 'Subscription canceled' };
    } catch (e: any) {
        return { error: e.message || 'Failed to cancel subscription' };
    }
}

export async function reactivateSubscription(teamId: number): Promise<BillingActionResult> {
    try {
        await verifyAdmin();

        await db.update(teams).set({
            isCanceled: false,
            subscriptionStatus: 'active',
            updatedAt: new Date(),
        }).where(eq(teams.id, teamId));

        revalidatePath('/superadmin/billing');
        return { success: 'Subscription reactivated' };
    } catch (e: any) {
        return { error: e.message || 'Failed to reactivate subscription' };
    }
}
