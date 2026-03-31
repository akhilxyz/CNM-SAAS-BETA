import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { tokenRequests, teams } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { eq, desc } from 'drizzle-orm';

export async function GET() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const rows = await db
        .select({
            id: tokenRequests.id,
            teamId: tokenRequests.teamId,
            teamName: teams.name,
            requestedTokens: tokenRequests.requestedTokens,
            reason: tokenRequests.reason,
            contactNumber: tokenRequests.contactNumber,
            status: tokenRequests.status,
            adminNote: tokenRequests.adminNote,
            createdAt: tokenRequests.createdAt,
        })
        .from(tokenRequests)
        .leftJoin(teams, eq(tokenRequests.teamId, teams.id))
        .orderBy(desc(tokenRequests.createdAt));

    return NextResponse.json(rows);
}
