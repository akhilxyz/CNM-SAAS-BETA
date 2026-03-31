import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { storageRequests, teams } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { eq, sql } from 'drizzle-orm';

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
        .from(storageRequests)
        .where(eq(storageRequests.id, id));

    if (!req) {
        return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    }
    if (req.status !== 'pending') {
        return NextResponse.json({ error: 'Request already processed' }, { status: 400 });
    }

    await db.transaction(async (tx) => {
        // Increase the team's storage limit
        await tx
            .update(teams)
            .set({ storageLimitMb: sql`${teams.storageLimitMb} + ${req.requestedStorageMb}` })
            .where(eq(teams.id, req.teamId));

        // Mark request as approved
        await tx
            .update(storageRequests)
            .set({ status: 'approved', adminNote: adminNote ?? null, updatedAt: new Date() })
            .where(eq(storageRequests.id, id));
    });

    return NextResponse.json({ success: true });
}
