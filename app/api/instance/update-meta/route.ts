import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { evolutionInstances } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export async function PATCH(request: Request) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { instanceId, metaAppId, metaAppSecret } = await request.json();

        if (!instanceId || !metaAppId) {
            return NextResponse.json({ error: 'Missing instanceId or metaAppId' }, { status: 400 });
        }

        // Update the instance
        await db.update(evolutionInstances)
            .set({
                metaAppId: metaAppId,
                metaAppSecret: metaAppSecret || null,
                updatedAt: new Date()
            })
            .where(and(
                eq(evolutionInstances.id, parseInt(instanceId)),
                eq(evolutionInstances.teamId, team.id)
            ));

        return NextResponse.json({ success: true, message: 'Instance updated successfully' });

    } catch (error: any) {
        console.error('Update instance error:', error);
        return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
    }
}
