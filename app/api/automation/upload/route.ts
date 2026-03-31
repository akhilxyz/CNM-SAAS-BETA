import { NextResponse } from 'next/server';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { files, teams } from '@/lib/db/schema';
import { uploadFileToGCS, gcsBucketName } from '@/lib/gcs';
import { eq } from 'drizzle-orm';

export async function POST(request: Request) {
  try {
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const team = await getTeamForUser();
    if (!team) return NextResponse.json({ error: 'Team not found' }, { status: 404 });

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const sizeMb = buffer.length / (1024 * 1024);

    const currentUsedMb = parseFloat(team.storageUsedMb as string) || 0;
    const limitMb = team.storageLimitMb || 0;

    if (sizeMb <= 0) {
      return NextResponse.json({ error: 'File size must be greater than 0 bytes.' }, { status: 400 });
    }

    if (currentUsedMb + sizeMb > limitMb) {
      return NextResponse.json({
        error: `Storage limit exceeded. Limit: ${limitMb}MB, Used: ${currentUsedMb.toFixed(2)}MB, File: ${sizeMb.toFixed(2)}MB`
      }, { status: 400 });
    }

    const { gcsPath, fileName } = await uploadFileToGCS(buffer, file.name, file.type, team.id);

    await db.transaction(async (tx) => {
      await tx.insert(files).values({
        teamId: team.id,
        userId: user.id,
        fileName: fileName,
        gcsPath: gcsPath,
        sizeMb: sizeMb.toString(),
      });

      const newUsedMb = (currentUsedMb + sizeMb).toFixed(2);
      await tx.update(teams).set({
        storageUsedMb: newUsedMb
      }).where(eq(teams.id, team.id));
    });

    const publicUrl = `https://storage.googleapis.com/${gcsBucketName}/${gcsPath}`;

    return NextResponse.json({
      url: publicUrl,
      filename: file.name,
      mimetype: file.type
    });

  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}