import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { woocommerceLogs } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const logs = await db.query.woocommerceLogs.findMany({
            where: eq(woocommerceLogs.teamId, team.id),
            orderBy: [desc(woocommerceLogs.createdAt)],
            limit: 50,
            with: {
                template: true
            }
        });

        return NextResponse.json({ logs });
    } catch (error: any) {
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
