import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { tokenPlans } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { eq } from 'drizzle-orm';

export async function PUT(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { planName, tokens, price, currency, isActive } = body;

    const { id } = await context.params;

    const [updated] = await db
        .update(tokenPlans)
        .set({ planName, tokens: Number(tokens), price: Number(price), currency, isActive, updatedAt: new Date() })
        .where(eq(tokenPlans.id, Number(id)))
        .returning();

    if (!updated) return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    return NextResponse.json(updated);
}

export async function DELETE(
    _request: Request,
    context: { params: Promise<{ id: string }> }
) {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await context.params;

    await db.delete(tokenPlans).where(eq(tokenPlans.id, Number(id)));
    return NextResponse.json({ success: true });
}
