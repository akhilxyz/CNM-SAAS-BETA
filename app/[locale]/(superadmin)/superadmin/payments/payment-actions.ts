'use server';

import { db } from '@/lib/db/drizzle';
import { offlinePayments, teams, plans } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { getUser } from '@/lib/db/queries';

async function verifyAdmin() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') throw new Error('Unauthorized');
    return user;
}

export type PaymentActionResult = { success?: string; error?: string };

/**
 * Approve an offline payment request.
 * Assigns the plan matching the planName to the team and marks status as 'approved'.
 */
export async function approveOfflinePayment(paymentId: string, planId: number): Promise<PaymentActionResult> {
    try {
        await verifyAdmin();

        const payment = await db.query.offlinePayments.findFirst({ where: eq(offlinePayments.id, paymentId) });
        if (!payment) return { error: 'Payment request not found' };

        const plan = await db.query.plans.findFirst({ where: eq(plans.id, planId) });
        if (!plan) return { error: 'Plan not found' };

        // Assign the plan to the team
        await db.update(teams).set({
            planId: plan.id,
            planName: plan.name,
            subscriptionStatus: 'active',
            isCanceled: false,
            updatedAt: new Date(),
        }).where(eq(teams.id, payment.teamId));

        // Mark payment as approved
        await db.update(offlinePayments).set({
            status: 'approved',
            updatedAt: new Date(),
        }).where(eq(offlinePayments.id, paymentId));

        revalidatePath('/superadmin/payments');
        return { success: `Request approved — ${plan.name} assigned to team` };
    } catch (e: any) {
        return { error: e.message || 'Failed to approve payment' };
    }
}

/**
 * Decline an offline payment request.
 */
export async function declineOfflinePayment(paymentId: string): Promise<PaymentActionResult> {
    try {
        await verifyAdmin();

        await db.update(offlinePayments).set({
            status: 'declined',
            updatedAt: new Date(),
        }).where(eq(offlinePayments.id, paymentId));

        revalidatePath('/superadmin/payments');
        return { success: 'Request declined' };
    } catch (e: any) {
        return { error: e.message || 'Failed to decline payment' };
    }
}

/**
 * Delete a payment record (after it's been handled).
 */
export async function deleteOfflinePayment(paymentId: string): Promise<PaymentActionResult> {
    try {
        await verifyAdmin();
        await db.delete(offlinePayments).where(eq(offlinePayments.id, paymentId));
        revalidatePath('/superadmin/payments');
        return { success: 'Record deleted' };
    } catch (e: any) {
        return { error: e.message || 'Failed to delete record' };
    }
}
