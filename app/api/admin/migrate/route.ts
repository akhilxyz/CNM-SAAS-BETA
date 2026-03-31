/**
 * TEMPORARY migration endpoint — runs pending DB migrations from the server environment.
 * IMPORTANT: Delete this file immediately after migration succeeds.
 * Protected by ADMIN_MIGRATE_SECRET env var.
 */
import { NextRequest, NextResponse } from 'next/server';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import path from 'path';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: NextRequest) {
    const secret = req.nextUrl.searchParams.get('secret');
    const adminSecret = process.env.ADMIN_MIGRATE_SECRET || process.env.AUTH_SECRET;

    if (!secret || secret !== adminSecret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const dbUrl = process.env.POSTGRES_URL;
    if (!dbUrl) {
        return NextResponse.json({ error: 'POSTGRES_URL not configured' }, { status: 500 });
    }

    let client: any;
    try {
        client = postgres(dbUrl, { max: 1 });
        const db = drizzle(client);

        const migrationsFolder = path.join(process.cwd(), 'lib/db/migrations');
        await migrate(db, { migrationsFolder });

        return NextResponse.json({ success: true, message: 'All migrations applied successfully' });
    } catch (err: any) {
        console.error('[migrate] Error:', err);
        return NextResponse.json({ error: err.message || 'Migration failed' }, { status: 500 });
    } finally {
        if (client) await client.end().catch(() => { });
    }
}
