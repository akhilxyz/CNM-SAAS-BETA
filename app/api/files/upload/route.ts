import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { files, teams } from '@/lib/db/schema';
import { uploadFileToGCS, gcsBucketName } from '@/lib/gcs';
import { eq } from 'drizzle-orm';

export async function POST(req: NextRequest) {
    try {
        const user = await getUser();
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const team = await getTeamForUser();
        if (!team) {
            return NextResponse.json({ error: 'Team not found' }, { status: 404 });
        }

        const isPaidPlan = team.plan && team.plan.amount > 0;
        if (!isPaidPlan) {
            return NextResponse.json({ error: 'Storage access requires a paid plan.' }, { status: 403 });
        }

        const formData = await req.formData();
        const file = formData.get('file') as File | null;

        if (!file) {
            return NextResponse.json({ error: 'No file provided' }, { status: 400 });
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

        return NextResponse.json({ success: true, message: 'File uploaded successfully', fileName, gcsPath, publicUrl, type: file.type });

    } catch (error: any) {
        console.error('File upload error:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
