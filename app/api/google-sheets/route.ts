import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { teams, teamMembers, users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { getUser } from '@/lib/db/queries';

async function getTeamRow() {
    const user = await getUser();
    if (!user) return null;

    // Find teamId from teamMembers
    const membership = await db
        .select({ teamId: teamMembers.teamId })
        .from(teamMembers)
        .where(eq(teamMembers.userId, user.id))
        .limit(1);

    if (!membership[0]) return null;

    // Directly select the teams row (including jsonb column)
    const teamRow = await db
        .select()
        .from(teams)
        .where(eq(teams.id, membership[0].teamId))
        .limit(1);

    return teamRow[0] || null;
}

export async function GET(req: NextRequest) {
    try {
        const team = await getTeamRow();
        if (!team) return NextResponse.json({ error: 'Unauthorized or team not found' }, { status: 401 });

        const googleSheets = Array.isArray(team.googleSheets) ? team.googleSheets : [];
        return NextResponse.json({ sheets: googleSheets });
    } catch (e: any) {
        console.error('[google-sheets GET]', e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const team = await getTeamRow();
        if (!team) return NextResponse.json({ error: 'Unauthorized or team not found' }, { status: 401 });

        const body = await req.json();
        const { name, url } = body;
        if (!name || !url) return NextResponse.json({ error: 'Name and URL are required' }, { status: 400 });

        const sheetId = Math.random().toString(36).substring(2, 10);
        const currentSheets = Array.isArray(team.googleSheets) ? team.googleSheets : [];
        const updatedSheets = [...currentSheets, { id: sheetId, name, url }];

        await db.update(teams)
            .set({ googleSheets: updatedSheets })
            .where(eq(teams.id, team.id));

        return NextResponse.json({ success: true, sheet: { id: sheetId, name, url } });
    } catch (e: any) {
        console.error('[google-sheets POST]', e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest) {
    try {
        const team = await getTeamRow();
        if (!team) return NextResponse.json({ error: 'Unauthorized or team not found' }, { status: 401 });

        const { searchParams } = new URL(req.url);
        const sheetId = searchParams.get('id');
        if (!sheetId) return NextResponse.json({ error: 'Sheet ID required' }, { status: 400 });

        const currentSheets = Array.isArray(team.googleSheets) ? team.googleSheets : [];
        const updatedSheets = currentSheets.filter((s: any) => s.id !== sheetId);

        await db.update(teams)
            .set({ googleSheets: updatedSheets })
            .where(eq(teams.id, team.id));

        return NextResponse.json({ success: true });
    } catch (e: any) {
        console.error('[google-sheets DELETE]', e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
