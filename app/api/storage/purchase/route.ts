import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { db } from '@/lib/db/drizzle';
import { storagePlans, addonPurchases } from '@/lib/db/schema';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { eq } from 'drizzle-orm';
import { getSettingValue } from '@/lib/settings-cache';

async function getRazorpay() {
    const keyId = await getSettingValue('RAZORPAY_KEY_ID');
    const keySecret = await getSettingValue('RAZORPAY_KEY_SECRET');
    if (!keyId || !keySecret) {
        throw new Error('Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
    }
    return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

export async function POST(request: Request) {
    try {
        const user = await getUser();
        const team = await getTeamForUser();
        if (!user || !team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const body = await request.json().catch(() => ({}));
        const planId = body.planId;
        if (!planId) return NextResponse.json({ error: 'planId is required' }, { status: 400 });

        const [plan] = await db.select().from(storagePlans).where(eq(storagePlans.id, Number(planId)));
        if (!plan || !plan.isActive) {
            return NextResponse.json({ error: 'Plan not found or inactive' }, { status: 404 });
        }

        const amountPaise = Number(plan.price);
        if (!Number.isInteger(amountPaise) || amountPaise < 100) {
            return NextResponse.json({ error: 'Invalid plan amount. Minimum order is ₹1.' }, { status: 400 });
        }

        const currency = (plan.currency || 'INR').toUpperCase().slice(0, 3);

        const razorpay = await getRazorpay();
        const order = await razorpay.orders.create({
            amount: amountPaise,
            currency,
            receipt: `storage_${team.id}_${plan.id}_${Date.now()}`,
            notes: { teamId: String(team.id), planId: String(plan.id), planType: 'storage' },
        });

        const [purchase] = await db
            .insert(addonPurchases)
            .values({
                teamId: team.id,
                planId: plan.id,
                planType: 'storage',
                amount: amountPaise,
                currency,
                razorpayOrderId: order.id,
                status: 'pending',
            })
            .returning();

        return NextResponse.json({ orderId: order.id, amount: order.amount, currency: order.currency, purchaseId: purchase.id });
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Payment setup failed';
        const raw = err && typeof err === 'object' ? err as Record<string, unknown> : {};
        const razorpayDesc = typeof raw.description === 'string'
            ? raw.description
            : (raw.error && typeof raw.error === 'object' && typeof (raw.error as { description?: string }).description === 'string')
                ? (raw.error as { description: string }).description
                : '';
        if (message.includes('Razorpay') || message.includes('not configured')) {
            console.error('[storage/purchase] Razorpay config error:', message);
            return NextResponse.json({ error: 'Payment is not configured. Please contact support.' }, { status: 503 });
        }
        console.error('[storage/purchase] Error:', err);
        const userMessage = razorpayDesc || (message && message.length < 120 ? message : '');
        return NextResponse.json(
            { error: userMessage || 'Unable to create order. Please try again.' },
            { status: 500 }
        );
    }
}
