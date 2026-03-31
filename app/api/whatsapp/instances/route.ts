import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { evolutionInstances, teams } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { getUser } from '@/lib/db/queries';
import { getUserWithTeam } from '@/lib/db/queries';

/**
 * GET /api/whatsapp/instances
 * Returns all embedded signup instances for the current team, with token balance.
 */
export async function GET(req: NextRequest) {
    try {
        const user = await getUser();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const userWithTeam = await getUserWithTeam(user.id);
        if (!userWithTeam?.teamId) {
            return NextResponse.json({ instances: [], tokenBalance: 0 });
        }
        const teamId = userWithTeam.teamId;

        const [instances, tokenRow] = await Promise.all([
            db.select({
                id: sql<string>`${evolutionInstances.id}::text`,
                teamId: evolutionInstances.teamId,
                businessName: evolutionInstances.businessName,
                phoneNumber: evolutionInstances.instanceNumber,
                displayPhoneNumber: evolutionInstances.instanceNumber,
                phoneNumberId: evolutionInstances.metaPhoneNumberId,
                wabaId: sql<string>`${evolutionInstances.metaBusinessId}::text`,
                businessManagerId: evolutionInstances.metaBusinessId,
                connectionType: evolutionInstances.connectionType,
                coexistenceStatus: evolutionInstances.coexistenceStatus,
                instanceStatus: sql<string>`'active'`,
                createdAt: evolutionInstances.createdAt,
            })
                .from(evolutionInstances)
                .where(and(
                    eq(evolutionInstances.teamId, teamId),
                    eq(evolutionInstances.connectionType, 'embedded')
                )),
            db.query.teams.findFirst({ where: eq(teams.id, teamId) }),
        ]);

        const tokenBalance = tokenRow ? (tokenRow.totalTokens - Number(tokenRow.tokenUsed)) : 0;

        // Attach token balance and webhook URL per instance
        const APP_URL = process.env.NEXT_PUBLIC_APP_URL || '';
        const enriched = instances.map(inst => ({
            ...inst,
            tokenBalance,
            webhookUrl: `${APP_URL}/api/webhook/whatsapp/${inst.id}`,
        }));

        return NextResponse.json({ instances: enriched, tokenBalance });
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}

/**
 * DELETE /api/whatsapp/instances
 * Disconnects and deletes an embedded instance.
 * Body: { instanceId: string }
 */
export async function DELETE(req: NextRequest) {
    try {
        const user = await getUser();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const userWithTeam = await getUserWithTeam(user.id);
        if (!userWithTeam?.teamId) return NextResponse.json({ error: 'No team' }, { status: 400 });

        const { instanceId } = await req.json();
        if (!instanceId) return NextResponse.json({ error: 'instanceId required' }, { status: 400 });

        await db.delete(evolutionInstances)
            .where(
                and(
                    eq(evolutionInstances.id, parseInt(instanceId)),
                    eq(evolutionInstances.teamId, userWithTeam.teamId)
                )
            );

        return NextResponse.json({ success: true });
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
