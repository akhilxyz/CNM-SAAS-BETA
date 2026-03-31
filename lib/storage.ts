import { db } from '@/lib/db/drizzle';
import { teams, files } from '@/lib/db/schema';
import { eq, sql } from 'drizzle-orm';

/**
 * Checks if a team has enough storage space for a new file.
 * @param teamId The ID of the team.
 * @param sizeMb The size of the file in MB.
 * @returns Promise<boolean> True if there is enough space, false otherwise.
 */
export async function hasStorageSpace(teamId: number, sizeMb: number): Promise<boolean> {
    const team = await db.query.teams.findFirst({
        where: eq(teams.id, teamId),
        columns: {
            storageLimitMb: true,
            storageUsedMb: true,
        },
    });

    if (!team) return false;

    const used = Number(team.storageUsedMb);
    const limit = team.storageLimitMb;

    // If limit is 0, we assume it's unconfigured or actually 0 space.
    // In this system, we check if used + size is <= limit.
    return (used + sizeMb) <= limit;
}

/**
 * Deducts (increments usage) storage for a team.
 * @param teamId The ID of the team.
 * @param sizeMb The size to add to storage_used_mb.
 */
export async function deductStorage(teamId: number, sizeMb: number): Promise<void> {
    await db
        .update(teams)
        .set({
            storageUsedMb: sql`${teams.storageUsedMb} + ${sizeMb}`,
            updatedAt: new Date(),
        })
        .where(eq(teams.id, teamId));
}
/**
 * Records a file upload in the database files table.
 * @param teamId The ID of the team.
 * @param userId The ID of the user who uploaded the file.
 * @param fileName The name of the file.
 * @param gcsPath The path of the file in GCS.
 * @param sizeMb The size of the file in MB.
 */
export async function saveFileRecord(
    teamId: number,
    userId: number,
    fileName: string,
    gcsPath: string,
    sizeMb: number
): Promise<void> {
    await db.insert(files).values({
        teamId,
        userId,
        fileName,
        gcsPath,
        sizeMb: sizeMb.toString(),
    });
}
