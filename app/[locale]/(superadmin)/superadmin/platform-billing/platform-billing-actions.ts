'use server';

import { getUser } from '@/lib/db/queries';
import { getSettingValue } from '@/lib/settings-cache';
import { db } from '@/lib/db/drizzle';
import { platformInfrastructureBilling } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import Razorpay from 'razorpay';
import crypto from 'crypto';

export type PlatformBillingData = {
    totalEstimatedMonthly: number;
    neon: {
        cost: number;
        storageUsedGb: number;
        activeBranches: number;
        computeUnits: number;
        status: 'connected' | 'disconnected';
        isPaid: boolean;
    };
    gcs: {
        cost: number;
        storageUsedGb: number;
        bandwidthGb: number;
        bucketName: string;
        status: 'connected' | 'disconnected';
        isPaid: boolean;
    };
    gcp: {
        cost: number;
        instanceUptimeDays: number;
        cpuUsagePercent: number;
        activeInstances: number;
        status: 'connected' | 'disconnected';
        isPaid: boolean;
    };
};

/**
 * Initializes default billing records for the current month if they don't exist.
 */
async function ensureMonthlyRecords(month: string) {
    const services = ['neon', 'gcs', 'gcp'];
    for (const service of services) {
        const existing = await db
            .select()
            .from(platformInfrastructureBilling)
            .where(
                and(
                    eq(platformInfrastructureBilling.billingMonth, month),
                    eq(platformInfrastructureBilling.serviceName, service)
                )
            );

        if (existing.length === 0) {
            let metadata = {};
            if (service === 'neon') metadata = { storageUsedGb: 0, activeBranches: 0, computeUnits: 0 };
            if (service === 'gcs') metadata = { storageUsedGb: 0, bandwidthGb: 0, bucketName: (await getSettingValue('GCS_BUCKET_NAME')) || 'cnm-media-storage' };
            if (service === 'gcp') metadata = { activeInstances: 1, instanceUptimeDays: 0, cpuUsagePercent: 0 };

            await db.insert(platformInfrastructureBilling).values({
                serviceName: service,
                billingMonth: month,
                cost: '0.00',
                isPaid: false,
                metadata: metadata
            });
        }
    }
}

/**
 * Fetches platform billing data from the database.
 */
export async function getPlatformBillingData(): Promise<PlatformBillingData> {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        throw new Error('Unauthorized');
    }

    const currentMonth = new Date().toISOString().slice(0, 7);
    await ensureMonthlyRecords(currentMonth);

    const rows = await db
        .select()
        .from(platformInfrastructureBilling)
        .where(eq(platformInfrastructureBilling.billingMonth, currentMonth));

    const neonRow = rows.find(r => r.serviceName === 'neon');
    const gcsRow = rows.find(r => r.serviceName === 'gcs');
    const gcpRow = rows.find(r => r.serviceName === 'gcp');

    const nm = (neonRow?.metadata || {}) as any;
    const gcm = (gcsRow?.metadata || {}) as any;
    const gcpm = (gcpRow?.metadata || {}) as any;

    const neonCost = Number(neonRow?.cost || 0);
    const gcsCost = Number(gcsRow?.cost || 0);
    const gcpCost = Number(gcpRow?.cost || 0);

    return {
        totalEstimatedMonthly: neonCost + gcsCost + gcpCost,
        neon: {
            cost: neonCost,
            storageUsedGb: Number(nm.storageUsedGb || 0),
            activeBranches: Number(nm.activeBranches || 0),
            computeUnits: Number(nm.computeUnits || 0),
            status: 'connected',
            isPaid: neonRow?.isPaid || false,
        },
        gcs: {
            cost: gcsCost,
            storageUsedGb: Number(gcm.storageUsedGb || 0),
            bandwidthGb: Number(gcm.bandwidthGb || 0),
            bucketName: String(gcm.bucketName || 'cnm-media-storage'),
            status: 'connected',
            isPaid: gcsRow?.isPaid || false,
        },
        gcp: {
            cost: gcpCost,
            instanceUptimeDays: Number(gcpm.instanceUptimeDays || 0),
            cpuUsagePercent: Number(gcpm.cpuUsagePercent || 0),
            activeInstances: Number(gcpm.activeInstances || 1),
            status: 'connected',
            isPaid: gcpRow?.isPaid || false,
        }
    };
}

export async function createBillingPaymentOrder(service: string, amount: number) {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') throw new Error('Unauthorized');

    const keyId = await getSettingValue('RAZORPAY_KEY_ID');
    const keySecret = await getSettingValue('RAZORPAY_KEY_SECRET');
    if (!keyId || !keySecret) throw new Error('Razorpay config missing');

    const amountPaise = Math.round(amount * 100);
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
        amount: amountPaise,
        currency: 'INR',
        receipt: `platform_${service}_${Date.now()}`
    });
    
    return { orderId: order.id, amount: order.amount, currency: order.currency, amountPaise };
}

export async function verifyBillingPayment(service: string, orderId: string, paymentId: string, signature: string) {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') throw new Error('Unauthorized');

    const keySecret = await getSettingValue('RAZORPAY_KEY_SECRET');
    if (!keySecret) throw new Error('Razorpay config missing');
    
    // Verify signature
    const generatedSignature = crypto.createHmac('sha256', keySecret).update(orderId + "|" + paymentId).digest('hex');
    if (generatedSignature !== signature) throw new Error('Invalid signature');
    
    const currentMonth = new Date().toISOString().slice(0, 7);

    // Mark as paid
    if (service === 'all') {
        await db.update(platformInfrastructureBilling)
            .set({ isPaid: true })
            .where(eq(platformInfrastructureBilling.billingMonth, currentMonth));
    } else {
        await db.update(platformInfrastructureBilling)
            .set({ isPaid: true })
            .where(
                and(
                    eq(platformInfrastructureBilling.billingMonth, currentMonth),
                    eq(platformInfrastructureBilling.serviceName, service)
                )
            );
    }
    
    revalidatePath('/[locale]/superadmin/platform-billing', 'page');
    return { success: true };
}
