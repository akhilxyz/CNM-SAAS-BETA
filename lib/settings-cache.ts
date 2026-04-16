/**
 * In-memory settings cache for system-wide integration configuration.
 *
 * Flow: Database → Memory Cache → Services (META, GCS, Razorpay, Resend)
 * Fallback: if a key isn't in DB, falls back to process.env.
 *
 * No Redis. Simple module-level Map for a single-process Next.js server.
 */

import { db } from '@/lib/db/drizzle';
import { systemSettings } from '@/lib/db/schema';
import { encrypt, decrypt } from '@/lib/encrypt';
import { eq } from 'drizzle-orm';

/** Keys whose values are encrypted at rest in the database */
export const SENSITIVE_KEYS = [
    'META_APP_SECRET',
    'RAZORPAY_KEY_SECRET',
    'RESEND_API_KEY',
    'GCS_PRIVATE_KEY',
    'NEON_API_KEY',
] as const;

export type SensitiveKey = (typeof SENSITIVE_KEYS)[number];

export function isSensitiveKey(key: string): boolean {
    return (SENSITIVE_KEYS as readonly string[]).includes(key);
}

// Module-level in-memory cache — persists for the lifetime of the Node process
let _cache: Map<string, string> | null = null;
let _loading: Promise<void> | null = null;

/**
 * Load all system settings from DB into the cache.
 * Decrypts sensitive values so the cache always holds plaintext.
 */
export async function loadSettingsFromDb(): Promise<void> {
    const rows = await db.select().from(systemSettings);

    const newCache = new Map<string, string>();
    for (const row of rows) {
        if (row.key && row.value !== null && row.value !== undefined) {
            try {
                const plaintext = row.isEncrypted ? decrypt(row.value) : row.value;
                newCache.set(row.key, plaintext);
            } catch {
                // If decryption fails, skip the key to avoid crashing
                console.error(`[settings-cache] Failed to decrypt key: ${row.key}`);
            }
        }
    }

    _cache = newCache;
}

/**
 * Ensure cache is loaded (lazy initialization, only loads once).
 */
async function ensureLoaded(): Promise<void> {
    if (_cache) return;
    if (_loading) return _loading;
    _loading = loadSettingsFromDb().finally(() => {
        _loading = null;
    });
    return _loading;
}

/**
 * Get a setting value.
 * Priority: DB cache → process.env fallback
 */
export async function getSettingValue(key: string): Promise<string | undefined> {
    await ensureLoaded();
    if (_cache?.has(key)) {
        return _cache.get(key);
    }
    // Fallback to environment variable
    return process.env[key] ?? undefined;
}

/**
 * Get a setting value synchronously (from cache only, no env fallback).
 * Call after ensureLoaded() or loadSettingsFromDb() has been awaited.
 */
export function getSettingValueSync(key: string): string | undefined {
    return _cache?.get(key) ?? process.env[key] ?? undefined;
}

/**
 * Refresh the in-memory cache from DB.
 * Call this after any setting is updated via the admin panel.
 */
export async function refreshSettingsCache(): Promise<void> {
    _cache = null;
    await loadSettingsFromDb();
}

/**
 * Upsert a single setting into the database and refresh the cache.
 */
export async function upsertSetting(key: string, value: string): Promise<void> {
    const sensitive = isSensitiveKey(key);
    const storedValue = sensitive ? encrypt(value) : value;

    // Check if exists
    const existing = await db.select().from(systemSettings).where(eq(systemSettings.key, key)).limit(1);

    if (existing.length > 0) {
        await db
            .update(systemSettings)
            .set({ value: storedValue, isEncrypted: sensitive, updatedAt: new Date() })
            .where(eq(systemSettings.key, key));
    } else {
        await db.insert(systemSettings).values({
            key,
            value: storedValue,
            isEncrypted: sensitive,
        });
    }

    // Update the cache directly so it's immediately consistent
    if (_cache) {
        _cache.set(key, value); // cache always holds plaintext
    }
}

/**
 * Get all current settings as a map of key → plaintext value.
 * Returns DB cache merged with env fallback for known integration keys.
 */
export async function getAllSettings(): Promise<Map<string, string>> {
    await ensureLoaded();
    return _cache ?? new Map();
}
