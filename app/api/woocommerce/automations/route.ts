import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { woocommerceAutomations } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const { automations } = await request.json();

        if (!Array.isArray(automations)) {
            return NextResponse.json({ error: 'Invalid input data' }, { status: 400 });
        }

        // Process each automation
        for (const auto of automations) {
            const { eventType, templateId, isActive } = auto;

            if (!eventType) continue;

            const existing = await db.query.woocommerceAutomations.findFirst({
                where: and(
                    eq(woocommerceAutomations.teamId, team.id),
                    eq(woocommerceAutomations.eventType, eventType)
                )
            });

            if (existing) {
                if (templateId) {
                    await db.update(woocommerceAutomations)
                        .set({ templateId: parseInt(templateId, 10), isActive, updatedAt: new Date() })
                        .where(eq(woocommerceAutomations.id, existing.id));
                } else {
                    // If deactivated / no template passed
                    await db.update(woocommerceAutomations)
                        .set({ isActive: false, updatedAt: new Date() })
                        .where(eq(woocommerceAutomations.id, existing.id));
                }
            } else if (templateId) {
                // Insert new
                await db.insert(woocommerceAutomations).values({
                    teamId: team.id,
                    eventType,
                    templateId: parseInt(templateId, 10),
                    isActive: isActive || false,
                });
            }
        }

        return NextResponse.json({ success: true, message: 'Automations updated successfully' });
    } catch (error: any) {
        console.error('WooCommerce Automations POST error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
