import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { tokenRequests } from '@/lib/db/schema';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { eq, and } from 'drizzle-orm';

export async function POST(request: Request) {
    const user = await getUser();
    const team = await getTeamForUser();
    if (!user || !team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const { requestedTokens, reason, contactNumber } = body;

    if (!requestedTokens || requestedTokens < 1) {
        return NextResponse.json({ error: 'requestedTokens must be a positive number' }, { status: 400 });
    }

    const existingPendingRequest = await db.query.tokenRequests.findFirst({
        where: and(
            eq(tokenRequests.teamId, team.id),
            eq(tokenRequests.status, 'pending')
        )
    });

    if (existingPendingRequest) {
        return NextResponse.json({ error: 'You already have a pending token request.' }, { status: 400 });
    }

    const [req] = await db
        .insert(tokenRequests)
        .values({
            teamId: team.id,
            requestedTokens: Number(requestedTokens),
            reason: reason || null,
            contactNumber: contactNumber ? String(contactNumber).trim().slice(0, 50) : null,
        })
        .returning();

    return NextResponse.json(req, { status: 201 });
}
