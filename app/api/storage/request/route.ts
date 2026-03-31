import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { storageRequests } from '@/lib/db/schema';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { eq, and } from 'drizzle-orm';

export async function POST(request: Request) {
    const user = await getUser();
    const team = await getTeamForUser();
    if (!user || !team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const { requestedStorageMb, reason } = body;

    if (!requestedStorageMb || requestedStorageMb < 1) {
        return NextResponse.json({ error: 'requestedStorageMb must be a positive number' }, { status: 400 });
    }

    const existingPendingRequest = await db.query.storageRequests.findFirst({
        where: and(
            eq(storageRequests.teamId, team.id),
            eq(storageRequests.status, 'pending')
        )
    });

    if (existingPendingRequest) {
        return NextResponse.json({ error: 'You already have a pending storage request.' }, { status: 400 });
    }

    const [req] = await db
        .insert(storageRequests)
        .values({ teamId: team.id, requestedStorageMb: Number(requestedStorageMb), reason })
        .returning();

    return NextResponse.json(req, { status: 201 });
}
