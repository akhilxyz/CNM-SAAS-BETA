import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { tokenRequests } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { eq } from 'drizzle-orm';

export async function POST(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const adminNote = body.adminNote as string | undefined;

    const { id } = await context.params;

    const [req] = await db
        .select()
        .from(tokenRequests)
        .where(eq(tokenRequests.id, Number(id)));

    if (!req) {
        return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    }
    if (req.status !== 'pending') {
        return NextResponse.json({ error: 'Request already processed' }, { status: 400 });
    }

    await db
        .update(tokenRequests)
        .set({ status: 'rejected', adminNote: adminNote ?? null, updatedAt: new Date() })
        .where(eq(tokenRequests.id, Number(id)));

    return NextResponse.json({ success: true });
}
