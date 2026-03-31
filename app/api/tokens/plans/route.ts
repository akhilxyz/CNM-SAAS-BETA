import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { tokenPlans } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { eq } from 'drizzle-orm';

export async function GET() {
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const plans = await db
        .select()
        .from(tokenPlans)
        .where(eq(tokenPlans.isActive, true))
        .orderBy(tokenPlans.price);

    return NextResponse.json(plans);
}
