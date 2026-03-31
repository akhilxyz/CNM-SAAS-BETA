import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { teams } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { asc } from 'drizzle-orm';

export async function GET() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const rows = await db
        .select({
            id: teams.id,
            name: teams.name,
            storageLimitMb: teams.storageLimitMb,
            storageUsedMb: teams.storageUsedMb,
            createdAt: teams.createdAt,
        })
        .from(teams)
        .orderBy(asc(teams.name));

    return NextResponse.json(rows);
}
