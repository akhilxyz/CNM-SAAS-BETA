import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { campaigns, campaignLeads, evolutionInstances, teams } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export async function POST(request: Request) {
  try {
    const team = await getTeamForUser();
    if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { name, instanceId, scheduledAt, templateId, leads } = await request.json();

    const instance = await db.query.evolutionInstances.findFirst({
      where: and(eq(evolutionInstances.id, parseInt(instanceId)), eq(evolutionInstances.teamId, team.id)),
    });

    if (!instance) return NextResponse.json({ error: 'Instance not found' }, { status: 404 });

    if (instance.connectionType === 'embedded') {
      const teamRow = await db.query.teams.findFirst({
        where: eq(teams.id, team.id)
      });
      if (!teamRow || teamRow.totalTokens - Number(teamRow.tokenUsed) <= 0) {
        return NextResponse.json({ error: 'Insufficient tokens to create campaign.' }, { status: 402 });
      }
    }

    const [newCampaign] = await db.insert(campaigns).values({
      teamId: team.id,
      instanceId: parseInt(instanceId),
      name,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
      templateId: templateId ? parseInt(templateId) : null,
      status: 'DRAFT',
      totalLeads: leads.length
    }).returning();

    if (leads && leads.length > 0) {
      const leadsData = leads.map((lead: any) => ({
        campaignId: newCampaign.id,
        phone: lead.phone,
        variables: lead.variables || {},
        status: 'PENDING'
      }));


      await db.insert(campaignLeads).values(leadsData);
    }

    return NextResponse.json(newCampaign);

  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}