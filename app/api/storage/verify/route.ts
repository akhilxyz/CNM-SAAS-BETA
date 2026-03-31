import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/lib/db/drizzle';
import { addonPurchases, storagePlans, teams } from '@/lib/db/schema';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { eq, sql } from 'drizzle-orm';

export async function POST(request: Request) {
    const user = await getUser();
    const team = await getTeamForUser();
    if (!user || !team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { razorpayOrderId, razorpayPaymentId, razorpaySignature, purchaseId } = await request.json();

    // Verify Razorpay signature
    const body = razorpayOrderId + '|' + razorpayPaymentId;
    const expectedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
        .update(body)
        .digest('hex');

    if (expectedSignature !== razorpaySignature) {
        return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
    }

    // Fetch purchase record
    const [purchase] = await db.select().from(addonPurchases).where(eq(addonPurchases.id, Number(purchaseId)));
    if (!purchase || purchase.teamId !== team.id || purchase.planType !== 'storage') {
        return NextResponse.json({ error: 'Purchase record not found' }, { status: 404 });
    }

    const [plan] = await db.select().from(storagePlans).where(eq(storagePlans.id, purchase.planId));
    if (!plan) return NextResponse.json({ error: 'Plan not found' }, { status: 404 });

    await db.transaction(async (tx) => {
        // Increase storage limit
        await tx
            .update(teams)
            .set({ storageLimitMb: sql`${teams.storageLimitMb} + ${plan.storageMb}` })
            .where(eq(teams.id, team.id));

        // Update purchase status
        await tx
            .update(addonPurchases)
            .set({ status: 'paid', razorpayPaymentId })
            .where(eq(addonPurchases.id, Number(purchaseId)));
    });

    return NextResponse.json({ success: true, addedStorageMb: plan.storageMb });
}
