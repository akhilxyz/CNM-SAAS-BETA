import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { wabaTemplates, evolutionInstances, teams } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export async function POST(request: Request) {
  try {
    const team = await getTeamForUser();
    if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { name, category, language, components, examples, instanceId } = await request.json();

    if (!instanceId) {
      return NextResponse.json({ error: 'Instance ID is required' }, { status: 400 });
    }

    const instance = await db.query.evolutionInstances.findFirst({
      where: and(
        eq(evolutionInstances.id, parseInt(instanceId)),
        eq(evolutionInstances.teamId, team.id),
        eq(evolutionInstances.integration, 'WHATSAPP-BUSINESS')
      ),
      columns: { id: true, metaToken: true, metaBusinessId: true, connectionType: true, metaAppId: true }
    });

    if (!instance || !instance.metaToken || !instance.metaBusinessId) {
      return NextResponse.json({ error: 'Invalid WABA instance.' }, { status: 404 });
    }

    if (instance.connectionType === 'embedded') {
      const teamRow = await db.query.teams.findFirst({
        where: eq(teams.id, team.id)
      });
      if (!teamRow || teamRow.totalTokens - Number(teamRow.tokenUsed) <= 0) {
        return NextResponse.json({ error: 'Insufficient tokens to create template.' }, { status: 402 });
      }
    }

    const formattedComponents = await Promise.all(components.map(async (comp: any) => {
      const newComp = { ...comp };

      if (newComp.type === 'HEADER') {
        if (['IMAGE', 'VIDEO', 'DOCUMENT'].includes(newComp.format) && examples?.headerHandle) {
          let finalHandle = examples.headerHandle;

          // If it's a raw URL from storage picker, we MUST upload it to Meta first!
          if (finalHandle.startsWith('http://') || finalHandle.startsWith('https://')) {
            try {
              console.log("[Template Creation] Fetching remote URL to upload to Meta:", finalHandle);
              const fileRes = await fetch(finalHandle);
              const fileBuffer = await fileRes.arrayBuffer();
              const contentLength = fileBuffer.byteLength;
              const contentType = fileRes.headers.get('content-type') || 'application/octet-stream';

              // 1. Create upload session
              const uploadParams = new URLSearchParams({
                file_name: `template_media`,
                file_length: contentLength.toString(),
                file_type: contentType,
                access_token: instance.metaToken as string
              });

              if (instance.metaAppId) {
                const sessionResponse = await fetch(
                  `https://graph.facebook.com/v21.0/${instance.metaAppId}/uploads?${uploadParams.toString()}`,
                  { method: 'POST' }
                );

                const sessionData = await sessionResponse.json();
                if (sessionResponse.ok && sessionData.id) {
                  // 2. Upload file data
                  const uploadResponse = await fetch(
                    `https://graph.facebook.com/v21.0/${sessionData.id}`,
                    {
                      method: 'POST',
                      headers: {
                        'Authorization': `OAuth ${instance.metaToken}`,
                        'file_offset': '0'
                      },
                      body: fileBuffer
                    }
                  );

                  const uploadData = await uploadResponse.json();
                  if (uploadResponse.ok && uploadData.h) {
                    finalHandle = uploadData.h; // Successfully swapped URL for Handle!
                    console.log("[Template Creation] Successfully converted URL to Meta handle:", finalHandle);
                  }
                }
              }
            } catch (err) {
              console.error("[Template Creation] Auto-upload error:", err);
              // Fallback to sending the URL and hoping Meta accepts it
            }
          }

          if (finalHandle.startsWith('http://') || finalHandle.startsWith('https://')) {
            newComp.example = { header_url: [finalHandle] };
          } else {
            newComp.example = { header_handle: [finalHandle] };
          }
        }
        if (newComp.format === 'TEXT' && newComp.text?.includes('{{1}}') && examples?.headerVar) {
          newComp.example = { header_text: [examples.headerVar] };
        }
      }

      if (newComp.type === 'BODY' && examples?.bodyVars && examples.bodyVars.length > 0) {
        newComp.example = { body_text: [examples.bodyVars] };
      }

      return newComp;
    }));

    const metaPayload = {
      name,
      category,
      language,
      allow_category_change: true,
      components: formattedComponents
    };

    const response = await fetch(
      `https://graph.facebook.com/v21.0/${instance.metaBusinessId}/message_templates`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${instance.metaToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(metaPayload)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const errorObj = data.error || {};
      const userMessage = errorObj.error_user_msg;
      const userTitle = errorObj.error_user_title;
      const techMessage = errorObj.message || 'Unknown Meta error';

      let finalMessage = userMessage || techMessage;

      if (userTitle) {
        finalMessage = `${userTitle}: ${finalMessage}`;
      }

      return NextResponse.json({
        error: finalMessage,
        details: errorObj
      }, { status: response.status });
    }

    const [newTemplate] = await db.insert(wabaTemplates).values({
      teamId: team.id,
      instanceId: instance.id,
      metaId: data.id,
      name,
      language,
      category,
      status: data.status || 'PENDING',
      components: formattedComponents,
    }).returning();

    return NextResponse.json(newTemplate);

  } catch (error: any) {
    console.error('Template Creation Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}