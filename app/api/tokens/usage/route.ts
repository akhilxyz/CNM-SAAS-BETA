import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { aiTokenUsageLogs, users } from '@/lib/db/schema';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { eq, desc } from 'drizzle-orm';

/**
 * GET /api/tokens/usage
 * Returns list of AI token usage for the current team (for "token usage by user" list).
 */
export async function GET(req: any) {
    const user = await getUser();
    const team = await getTeamForUser();
    if (!user || !team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const limit = Math.min(Number(searchParams.get('limit')) || 20, 100);
    const offset = Number(searchParams.get('offset')) || 0;

    const rows = await db
        .select({
            id: aiTokenUsageLogs.id,
            userId: aiTokenUsageLogs.userId,
            tokensUsed: aiTokenUsageLogs.tokensUsed,
            createdAt: aiTokenUsageLogs.createdAt,
            userName: users.name,
            userEmail: users.email,
        })
        .from(aiTokenUsageLogs)
        .leftJoin(users, eq(aiTokenUsageLogs.userId, users.id))
        .where(eq(aiTokenUsageLogs.teamId, team.id))
        .orderBy(desc(aiTokenUsageLogs.createdAt))
        .limit(limit)
        .offset(offset);

    return NextResponse.json(rows);
}
