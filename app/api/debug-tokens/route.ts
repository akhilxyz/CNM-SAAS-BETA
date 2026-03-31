import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { teams, evolutionInstances, whatsappTokenLogs } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';

export async function GET() {
    try {
        const allTeams = await db.query.teams.findMany();
        const latestLogs = await db.query.whatsappTokenLogs.findMany({
            orderBy: [desc(whatsappTokenLogs.createdAt)],
            limit: 10
        });
        const instances = await db.query.evolutionInstances.findMany({
            columns: { id: true, teamId: true, instanceName: true, connectionType: true }
        });

        return NextResponse.json({
            teams: allTeams.map(t => ({
                id: t.id,
                name: t.name,
                totalTokens: t.totalTokens,
                tokenUsed: t.tokenUsed,
                balance: t.totalTokens - Number(t.tokenUsed)
            })),
            instances,
            latestLogs
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
