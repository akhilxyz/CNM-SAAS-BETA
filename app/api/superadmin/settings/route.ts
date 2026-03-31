import { NextRequest, NextResponse } from 'next/server';
import { getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { systemSettings } from '@/lib/db/schema';
import { encrypt } from '@/lib/encrypt';
import { SENSITIVE_KEYS, isSensitiveKey, refreshSettingsCache, upsertSetting } from '@/lib/settings-cache';
import { eq } from 'drizzle-orm';

// All integration keys that appear in the settings panel
const ALL_KEYS = [
    'META_APP_ID',
    'META_APP_SECRET',
    'NEXT_PUBLIC_META_APP_ID',
    'NEXT_PUBLIC_META_CONFIG_ID',
    'GCS_PROJECT_ID',
    'GCS_CLIENT_EMAIL',
    'GCS_PRIVATE_KEY',
    'GCS_BUCKET_NAME',
    'RAZORPAY_KEY_ID',
    'RAZORPAY_KEY_SECRET',
    'RESEND_API_KEY',
] as const;

async function requireSuperAdmin() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return null;
    }
    return user;
}

/**
 * GET /api/superadmin/settings
 * Returns all integration settings. Sensitive values are masked as "********".
 * Non-DB keys fall back to process.env.
 */
export async function GET() {
    const user = await requireSuperAdmin();
    if (!user) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Load from DB
    const rows = await db.select().from(systemSettings);
    const dbMap = new Map(rows.map((r) => [r.key, r]));

    const result: Record<string, { value: string; isInDb: boolean; isEncrypted: boolean }> = {};

    for (const key of ALL_KEYS) {
        const row = dbMap.get(key);
        const sensitive = isSensitiveKey(key);

        if (row) {
            result[key] = {
                value: sensitive ? '********' : (row.value ?? ''),
                isInDb: true,
                isEncrypted: row.isEncrypted,
            };
        } else {
            // Fallback to env
            const envVal = process.env[key] ?? '';
            result[key] = {
                value: sensitive && envVal ? '********' : envVal,
                isInDb: false,
                isEncrypted: false,
            };
        }
    }

    return NextResponse.json({ settings: result });
}

/**
 * POST /api/superadmin/settings
 * Body: { settings: Record<string, string> }
 * Updates one or more settings. Skips fields where value is "********" (unchanged sensitive).
 * Refreshes in-memory cache after save.
 */
export async function POST(req: NextRequest) {
    const user = await requireSuperAdmin();
    if (!user) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const settings: Record<string, string> = body.settings ?? {};

    const updates: Array<{ key: string; value: string }> = [];

    for (const [key, value] of Object.entries(settings)) {
        if (!ALL_KEYS.includes(key as (typeof ALL_KEYS)[number])) continue;
        // Skip masked placeholders — user didn't change this sensitive field
        if (value === '********') continue;
        // Skip empty — user cleared the field intentionally
        updates.push({ key, value });
    }

    for (const { key, value } of updates) {
        await upsertSetting(key, value);
    }

    await refreshSettingsCache();

    return NextResponse.json({ success: true, updated: updates.map((u) => u.key) });
}
