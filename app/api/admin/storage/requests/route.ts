import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { storageRequests, teams } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { eq, desc } from 'drizzle-orm';

export async function GET() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const rows = await db
        .select({
            id: storageRequests.id,
            teamId: storageRequests.teamId,
            teamName: teams.name,
            requestedStorageMb: storageRequests.requestedStorageMb,
            reason: storageRequests.reason,
            status: storageRequests.status,
            adminNote: storageRequests.adminNote,
            createdAt: storageRequests.createdAt,
        })
        .from(storageRequests)
        .leftJoin(teams, eq(storageRequests.teamId, teams.id))
        .orderBy(desc(storageRequests.createdAt));

    return NextResponse.json(rows);
}
