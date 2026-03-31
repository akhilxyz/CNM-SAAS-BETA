'use server';

import { db } from '@/lib/db/drizzle';
import { evolutionInstances, teams } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { getUser } from '@/lib/db/queries';

const EVO_URL = process.env.EVOLUTION_API_URL || 'http://localhost:8080';
const EVO_KEY = process.env.EVOLUTION_API_KEY || '';

async function verifyAdmin() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') throw new Error('Unauthorized');
    return user;
}

export type WAActionResult = { success?: string; error?: string };

/** Fetch live instance status from Evolution API */
export async function fetchInstanceStatus(instanceName: string): Promise<{
    status: string; error?: string;
}> {
    try {
        const res = await fetch(`${EVO_URL}/instance/fetchInstances?instanceName=${encodeURIComponent(instanceName)}`, {
            headers: { apikey: EVO_KEY },
            cache: 'no-store',
        });
        if (!res.ok) return { status: 'unknown', error: `HTTP ${res.status}` };
        const data = await res.json();
        const inst = Array.isArray(data) ? data[0] : data?.instance || data;
        return { status: inst?.connectionStatus || inst?.state || 'unknown' };
    } catch (e: any) {
        return { status: 'error', error: e.message };
    }
}

/** Disconnect an instance from Evolution API and remove from DB */
export async function disconnectInstance(instanceId: number): Promise<WAActionResult> {
    try {
        await verifyAdmin();
        const inst = await db.query.evolutionInstances.findFirst({ where: eq(evolutionInstances.id, instanceId) });
        if (!inst) return { error: 'Instance not found' };

        // Call Evolution API to logout
        try {
            await fetch(`${EVO_URL}/instance/logout/${encodeURIComponent(inst.instanceName)}`, {
                method: 'DELETE',
                headers: { apikey: EVO_KEY },
            });
        } catch (_) { /* ignore if API unreachable */ }

        await db.delete(evolutionInstances).where(eq(evolutionInstances.id, instanceId));
        revalidatePath('/superadmin/whatsapp');
        return { success: 'Instance disconnected and removed' };
    } catch (e: any) {
        return { error: e.message || 'Failed to disconnect' };
    }
}

/** Reassign instance to a different team */
export async function reassignInstance(instanceId: number, teamId: number): Promise<WAActionResult> {
    try {
        await verifyAdmin();
        await db.update(evolutionInstances).set({ teamId, updatedAt: new Date() }).where(eq(evolutionInstances.id, instanceId));
        revalidatePath('/superadmin/whatsapp');
        return { success: 'Instance reassigned successfully' };
    } catch (e: any) {
        return { error: e.message || 'Failed to reassign' };
    }
}

/** Restart an instance via Evolution API */
export async function restartInstance(instanceName: string): Promise<WAActionResult> {
    try {
        await verifyAdmin();
        const res = await fetch(`${EVO_URL}/instance/restart/${encodeURIComponent(instanceName)}`, {
            method: 'PUT',
            headers: { apikey: EVO_KEY },
        });
        if (!res.ok) return { error: `API error ${res.status}` };
        return { success: 'Instance restarted' };
    } catch (e: any) {
        return { error: e.message || 'Failed to restart' };
    }
}
