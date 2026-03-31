import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getUser } from '@/lib/db/queries';
import { storageRequests, teams } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function POST(req: NextRequest) {
    try {
        const user = await getUser();

        // Enforce admin privileges
        if (!user || user.role !== 'admin') {
            return NextResponse.json({ error: 'Unauthorized. Admin access required.' }, { status: 403 });
        }

        const body = await req.json();
        const { requestId, approve } = body;

        if (!requestId) return NextResponse.json({ error: 'requestId is required' }, { status: 400 });

        const requestRecord = await db.query.storageRequests.findFirst({
            where: eq(storageRequests.id, requestId)
        });

        if (!requestRecord) {
            return NextResponse.json({ error: 'Request not found' }, { status: 404 });
        }

        if (requestRecord.status !== 'pending') {
            return NextResponse.json({ error: 'Request is already processed' }, { status: 400 });
        }

        if (approve) {
            await db.transaction(async (tx) => {
                await tx.update(storageRequests)
                    .set({ status: 'approved', updatedAt: new Date() })
                    .where(eq(storageRequests.id, requestId));

                const teamData = await tx.query.teams.findFirst({ where: eq(teams.id, requestRecord.teamId) });
                if (teamData) {
                    const newLimit = (teamData.storageLimitMb || 0) + requestRecord.requestedStorageMb;
                    await tx.update(teams)
                        .set({ storageLimitMb: newLimit })
                        .where(eq(teams.id, requestRecord.teamId));
                }
            });
            return NextResponse.json({ success: true, message: 'Request approved and storage limit increased.' });
        } else {
            await db.update(storageRequests)
                .set({ status: 'rejected' })
                .where(eq(storageRequests.id, requestId));
            return NextResponse.json({ success: true, message: 'Request rejected.' });
        }

    } catch (error: any) {
        console.error('Admin approve error:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
