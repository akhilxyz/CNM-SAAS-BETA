// instrumentation.ts — runs once on server startup (Next.js instrumentation hook)
// This self-triggers the campaign cron every 60 seconds without any external service.

export async function register() {
    // Only run in Node.js runtime, not Edge
    if (process.env.NEXT_RUNTIME === 'nodejs') {
        const CRON_INTERVAL_MS = 60 * 1000; // every 60 seconds
        const CRON_SECRET = process.env.CRON_SECRET;
        const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

        if (!CRON_SECRET) {
            console.warn('[CRON] CRON_SECRET is not set — campaign scheduler will not run.');
            return;
        }

        console.log(`[CRON] Campaign scheduler started (interval: ${CRON_INTERVAL_MS / 1000}s)`);

        const runCron = async () => {
            try {
                const res = await fetch(`${BASE_URL}/api/cron/campaigns?secret=${CRON_SECRET}`, {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' }
                });
                const data = await res.json();
                if (data.results?.length || data.stuckReset > 0) {
                    console.log(`[CRON] Standard Campaigns — Triggered: ${data.results?.length || 0}, Stuck Reset: ${data.stuckReset || 0}`);
                }

                // Drip Campaigns Worker
                const dripRes = await fetch(`${BASE_URL}/api/cron/drip?secret=${CRON_SECRET}`, {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' }
                });
                const dripData = await dripRes.json();
                if (dripData.results?.length) {
                    console.log(`[CRON] Drip Campaigns — Sent: ${dripData.sent}, Failed: ${dripData.failed}`);
                }
            } catch (err: any) {
                console.error('[CRON] Error running campaign cron:', err.message);
            }
        };

        // Run immediately on startup, then every minute
        setTimeout(runCron, 5000); // 5s delay to let server fully boot
        setInterval(runCron, CRON_INTERVAL_MS);
    }
}
