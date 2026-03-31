import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { storagePlans } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { eq } from 'drizzle-orm';

export async function GET() {
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const plans = await db
        .select()
        .from(storagePlans)
        .where(eq(storagePlans.isActive, true))
        .orderBy(storagePlans.price);

    return NextResponse.json(plans);
}
