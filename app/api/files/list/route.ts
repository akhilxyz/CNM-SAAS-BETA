import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { files } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import { getFileDownloadUrl, gcsBucketName } from '@/lib/gcs';

export async function GET(req: NextRequest) {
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

        const teamFiles = await db.query.files.findMany({
            where: eq(files.teamId, team.id),
            orderBy: [desc(files.createdAt)],
            with: {
                user: {
                    columns: {
                        name: true,
                        email: true,
                    }
                }
            }
        });

        const filesWithUrls = await Promise.all(
            teamFiles.map(async (file) => {
                const publicUrl = `https://storage.googleapis.com/${gcsBucketName}/${file.gcsPath}`;
                try {
                    const url = await getFileDownloadUrl(file.gcsPath, file.fileName);
                    return {
                        ...file,
                        downloadUrl: url,
                        publicUrl,
                    };
                } catch (error) {
                    console.error(`Failed to generate signed URL for file ${file.id}:`, error);
                    return {
                        ...file,
                        downloadUrl: null, // Fallback if signed URL fails
                        publicUrl,
                    };
                }
            })
        );

        const limitMb = team.storageLimitMb || 0;

        return NextResponse.json({
            files: filesWithUrls,
            storageUsedMb: team.storageUsedMb,
            storageLimitMb: limitMb
        });

    } catch (error: any) {
        console.error('List files error:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
