import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { wabaTemplates, evolutionInstances } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export async function POST(request: Request) {
  try {
    const team = await getTeamForUser();
    if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { instanceId } = await request.json();

    if (!instanceId) {
      return NextResponse.json({ error: 'Instance ID is required' }, { status: 400 });
    }

    const instance = await db.query.evolutionInstances.findFirst({
      where: and(
        eq(evolutionInstances.id, parseInt(instanceId)),
        eq(evolutionInstances.teamId, team.id),
        eq(evolutionInstances.integration, 'WHATSAPP-BUSINESS')
      ),
      columns: { id: true, metaToken: true, metaBusinessId: true }
    });

    if (!instance || !instance.metaToken || !instance.metaBusinessId) {
      return NextResponse.json({ error: 'Invalid WABA instance.' }, { status: 404 });
    }

    const fields = 'name,status,category,language,components,id';
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${instance.metaBusinessId}/message_templates?fields=${fields}&limit=100`,
      {
        headers: { 'Authorization': `Bearer ${instance.metaToken}` }
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      return NextResponse.json({ error: 'Failed to fetch from Meta', details: errorData }, { status: response.status });
    }

    const data = await response.json();
    const templates = data.data || [];

    // Process templates sequentially
    const results = [];
    for (const tpl of templates) {
      // 1. Try to find existing template by Meta ID AND Instance ID
      const existingByMeta = await db.query.wabaTemplates.findFirst({
        where: and(
          eq(wabaTemplates.metaId, tpl.id),
          eq(wabaTemplates.instanceId, instance.id)
        )
      });

      if (existingByMeta) {
        // Template exists for THIS instance. Update it.
        await db.update(wabaTemplates)
          .set({
            name: tpl.name,
            language: tpl.language,
            category: tpl.category,
            status: tpl.status,
            components: tpl.components || [],
            updatedAt: new Date()
          })
          .where(eq(wabaTemplates.id, existingByMeta.id));

        results.push({ id: tpl.id, action: 'updated' });

      } else {
        // 2. Not found for this instance. Check if exists by Name + Language (Migration/Link case)
        const existingByName = await db.query.wabaTemplates.findFirst({
          where: and(
            eq(wabaTemplates.instanceId, instance.id),
            eq(wabaTemplates.name, tpl.name),
            eq(wabaTemplates.language, tpl.language)
          )
        });

        if (existingByName) {
          // Found by name for this instance. Update ID and other fields.
          await db.update(wabaTemplates)
            .set({
              metaId: tpl.id, // Update the ID
              category: tpl.category,
              status: tpl.status,
              components: tpl.components || [],
              updatedAt: new Date()
            })
            .where(eq(wabaTemplates.id, existingByName.id));

          results.push({ id: tpl.id, action: 'linked' });
        } else {
          // 3. New Template for this instance (even if Meta ID exists for another instance)
          await db.insert(wabaTemplates).values({
            teamId: team.id,
            instanceId: instance.id,
            metaId: tpl.id,
            name: tpl.name,
            language: tpl.language,
            category: tpl.category,
            status: tpl.status,
            components: tpl.components || [],
            updatedAt: new Date()
          });
          results.push({ id: tpl.id, action: 'created' });
        }
      }
    }

    return NextResponse.json({
      success: true,
      count: templates.length,
      message: `Synced ${templates.length} templates.`
    });

  } catch (error: any) {
    console.error('Template Sync Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}