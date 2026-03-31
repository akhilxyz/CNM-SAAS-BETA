import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { evolutionInstances } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export async function POST(request: Request) {
    try {
        const team = await getTeamForUser();
        if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const formData = await request.formData();
        const file = formData.get('file') as File;
        const instanceId = formData.get('instanceId') as string;
        const fileType = formData.get('fileType') as string; // 'image', 'video', 'document'

        if (!file || !instanceId || !fileType) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        // Validate file type
        const validTypes: Record<string, string[]> = {
            image: ['image/jpeg', 'image/png'],
            video: ['video/mp4', 'video/3gpp'],
            document: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
        };

        if (!validTypes[fileType]?.includes(file.type)) {
            return NextResponse.json({
                error: `Invalid file type. Allowed types for ${fileType}: ${validTypes[fileType]?.join(', ')}`
            }, { status: 400 });
        }

        // Get instance details
        const instance = await db.query.evolutionInstances.findFirst({
            where: and(
                eq(evolutionInstances.id, parseInt(instanceId)),
                eq(evolutionInstances.teamId, team.id),
                eq(evolutionInstances.integration, 'WHATSAPP-BUSINESS')
            ),
            columns: { id: true, metaToken: true, metaAppId: true }
        });

        console.log("instancezzzzzzzz", instance);
        console.log("metaAppId value:", instance?.metaAppId);
        console.log("metaAppId is null?", instance?.metaAppId === null);
        console.log("metaAppId is undefined?", instance?.metaAppId === undefined);

        if (!instance || !instance.metaToken || !instance.metaAppId) {
            return NextResponse.json({ error: 'Invalid WABA instance or missing App ID. Please add your Meta App ID in Settings → Connect.' }, { status: 404 });
        }

        // Step 1: Create upload session using Meta App ID
        // Meta requires query parameters, not JSON body
        const fileLength = file.size;
        const fileName = file.name;

        const uploadParams = new URLSearchParams({
            file_name: fileName,
            file_length: fileLength.toString(),
            file_type: file.type,
            access_token: instance.metaToken
        });

        const sessionResponse = await fetch(
            `https://graph.facebook.com/v21.0/${instance.metaAppId}/uploads?${uploadParams.toString()}`,
            {
                method: 'POST'
            }
        );

        const sessionData = await sessionResponse.json();

        if (!sessionResponse.ok) {
            console.error('Upload session error:', sessionData);
            return NextResponse.json({
                error: sessionData.error?.message || 'Failed to create upload session'
            }, { status: sessionResponse.status });
        }

        const uploadSessionId = sessionData.id;

        // Step 2: Upload file data
        const fileBuffer = await file.arrayBuffer();
        const uploadResponse = await fetch(
            `https://graph.facebook.com/v21.0/${uploadSessionId}`,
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

        if (!uploadResponse.ok) {
            console.error('File upload error:', uploadData);
            return NextResponse.json({
                error: uploadData.error?.message || 'Failed to upload file'
            }, { status: uploadResponse.status });
        }

        // Log the upload response for debugging
        console.log('[Media Upload] Meta response:', JSON.stringify(uploadData, null, 2));
        console.log('[Media Upload] File handle (h):', uploadData.h);

        // Return the file handle (h)
        return NextResponse.json({
            success: true,
            fileHandle: uploadData.h,
            fileName: fileName
        });

    } catch (error: any) {
        console.error('Media Upload Error:', error);
        return NextResponse.json({
            error: error.message || 'Internal server error'
        }, { status: 500 });
    }
}
