import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { storagePlans } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { eq } from 'drizzle-orm';

export async function GET() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const plans = await db.select().from(storagePlans).orderBy(storagePlans.price);
    return NextResponse.json(plans);
}

export async function POST(request: Request) {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { planName, storageMb, price, currency = 'INR', isActive = true } = body;
    if (!planName || !storageMb || price == null) {
        return NextResponse.json({ error: 'planName, storageMb, and price are required' }, { status: 400 });
    }

    const [plan] = await db
        .insert(storagePlans)
        .values({ planName, storageMb: Number(storageMb), price: Number(price), currency, isActive })
        .returning();

    return NextResponse.json(plan, { status: 201 });
}
