import 'dotenv/config';
import { db } from '@/lib/db/drizzle';
import { eq } from 'drizzle-orm';
import { dripCampaigns, dripCampaignSubscribers, dripExecutionQueue, contacts, teams, chats } from '@/lib/db/schema';
import { enrollContact } from '@/lib/drip-scheduler';

async function verifyFlowEngine() {
    console.log('--- STARTING FLOW ENGINE VALIDATION ---');

    // 1. Get a test team & contact
    const testTeam = await db.query.teams.findFirst();
    const testContact = await db.query.contacts.findFirst({
        where: eq(contacts.teamId, testTeam!.id)
    });

    if (!testContact) {
        console.log('No test contact found to run verification.');
        return;
    }

    // 2. Draft a sample Flow Tree JSON
    const flowData = {
        nodes: [
            { id: 'trigger_1', type: 'trigger', data: { triggerType: 'tag_added' } },
            { id: 'delay_1', type: 'delay', data: { delayValue: 1, delayUnit: 'minutes' } },
            { id: 'msg_1', type: 'message', data: { messageType: 'custom', customText: 'Verification Passed!' } }
        ],
        edges: [
            { id: 'e1', source: 'trigger_1', target: 'delay_1' },
            { id: 'e2', source: 'delay_1', target: 'msg_1' }
        ]
    };

    // 3. Create the mock campaign
    const [camp] = await db.insert(dripCampaigns).values({
        teamId: testTeam!.id,
        instanceId: 1, // Mock instance id
        name: 'Architecture Verification Graph',
        status: 'active',
        flowData: flowData
    }).returning();
    console.log(`Created Flow Campaign [ID: ${camp.id}]`);

    // 4. Enroll the contact into the trigger head
    console.log(`Enrolling Contact [ID: ${testContact.id}]...`);
    await enrollContact(camp.id, testContact.id);

    // 5. Verify the Delay Node was correctly detected and queued
    const sub = await db.query.dripCampaignSubscribers.findFirst({
        where: eq(dripCampaignSubscribers.dripCampaignId, camp.id)
    });
    console.log(`Subscriber State: ${sub?.status}, Current Node: ${sub?.currentNodeId}`);

    let queue = await db.query.dripExecutionQueue.findMany({
        where: eq(dripExecutionQueue.subscriberId, sub!.id)
    });
    console.log(`Nodes inside Cron Queue (Pending Delay): ${queue.length}`);
    if (queue.length > 0) {
        console.log(`Queue Target Node: ${queue[0].nodeId}, Scheduled For: ${queue[0].scheduledAt}`);

        // 6. Fast-forward time to simulate the background cron executing the node immediately
        console.log('Fast-forwarding queue timestamp...');
        await db.update(dripExecutionQueue)
            .set({ scheduledAt: new Date(Date.now() - 100000) }) // 100 seconds ago
            .where(eq(dripExecutionQueue.id, queue[0].id));

        console.log('--- EXECUTING CRON JOB API LOOP ---');
        // Fetch the local worker route function directly for speed
        const { GET: executeCron } = await import('@/app/api/cron/drip/route.js' as any).catch(e => require('@/app/api/cron/drip/route.ts'));
        const req = new Request('http://localhost:3000/api/cron/drip');
        const res = await executeCron(req);
        console.log(`Cron Execution Response: ${await res.text()}`);
    }

    // 7. Cleanup
    console.log('Cleaning up verification artifacts...');
    await db.delete(dripCampaigns).where(eq(dripCampaigns.id, camp.id));
    console.log('--- VERIFICATION COMPLETE ---');
    process.exit(0);
}

verifyFlowEngine().catch(console.error);
