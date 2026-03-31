import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { woocommerceSettings, woocommerceAutomations } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const settings = await db.query.woocommerceSettings.findFirst({
            where: eq(woocommerceSettings.teamId, team.id)
        });

        const automations = await db.query.woocommerceAutomations.findMany({
            where: eq(woocommerceAutomations.teamId, team.id)
        });

        return NextResponse.json({ settings, automations });
    } catch (error: any) {
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { storeUrl, consumerKey, consumerSecret, instanceId } = await request.json();

        if (!storeUrl || !consumerKey || !consumerSecret || !instanceId) {
            return NextResponse.json({ error: 'All fields are required' }, { status: 400 });
        }

        const numericInstanceId = parseInt(instanceId, 10);

        const existingSettings = await db.query.woocommerceSettings.findFirst({
            where: eq(woocommerceSettings.teamId, team.id)
        });

        if (existingSettings) {
            // Update
            await db.update(woocommerceSettings)
                .set({
                    storeUrl,
                    consumerKey,
                    consumerSecret,
                    instanceId: numericInstanceId,
                    updatedAt: new Date()
                })
                .where(eq(woocommerceSettings.id, existingSettings.id));
        } else {
            // Insert
            await db.insert(woocommerceSettings).values({
                teamId: team.id,
                storeUrl,
                consumerKey,
                consumerSecret,
                instanceId: numericInstanceId
            });
        }

        return NextResponse.json({ success: true, message: 'WooCommerce settings saved' });
    } catch (error: any) {
        console.error('WooCommerce Settings POST error:', error);
        return NextResponse.json({ error: error?.message || 'Internal Server Error' }, { status: 500 });
    }
}
