import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { tokenPlans } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';

export async function GET() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const plans = await db.select().from(tokenPlans).orderBy(tokenPlans.price);
    return NextResponse.json(plans);
}

export async function POST(request: Request) {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { planName, tokens, price, currency = 'INR', isActive = true } = body;
    if (!planName || !tokens || price == null) {
        return NextResponse.json({ error: 'planName, tokens, and price are required' }, { status: 400 });
    }

    const [plan] = await db
        .insert(tokenPlans)
        .values({ planName, tokens: Number(tokens), price: Number(price), currency, isActive })
        .returning();

    return NextResponse.json(plan, { status: 201 });
}
