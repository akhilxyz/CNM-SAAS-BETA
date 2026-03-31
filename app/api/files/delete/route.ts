import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { files, teams } from '@/lib/db/schema';
import { deleteFileFromGCS } from '@/lib/gcs';
import { eq, and } from 'drizzle-orm';

export async function DELETE(req: NextRequest) {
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

        const { searchParams } = new URL(req.url);
        const fileId = searchParams.get('fileId');

        if (!fileId) {
            return NextResponse.json({ error: 'fileId is required' }, { status: 400 });
        }

        const fileRecord = await db.query.files.findFirst({
            where: and(eq(files.id, fileId), eq(files.teamId, team.id))
        });

        if (!fileRecord) {
            return NextResponse.json({ error: 'File not found' }, { status: 404 });
        }

        await deleteFileFromGCS(fileRecord.gcsPath);

        await db.transaction(async (tx) => {
            await tx.delete(files).where(eq(files.id, fileId));

            const sizeToRemove = parseFloat(fileRecord.sizeMb as string) || 0;
            const currentUsedMb = parseFloat(team.storageUsedMb as string) || 0;
            const newUsedMb = Math.max(0, currentUsedMb - sizeToRemove).toFixed(2);

            await tx.update(teams).set({
                storageUsedMb: newUsedMb
            }).where(eq(teams.id, team.id));
        });

        return NextResponse.json({ success: true, message: 'File deleted successfully' });

    } catch (error: any) {
        console.error('File delete error:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
