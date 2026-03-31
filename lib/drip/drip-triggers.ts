import { db } from '@/lib/db/drizzle';
import { dripCampaigns } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { enrollContact } from '@/lib/drip-scheduler';

/**
 * Trigger active tag-based drip campaigns when a contact receives a tag.
 */
export async function triggerDripCampaignsForTag(teamId: number, contactId: number, tagId: number) {
    try {
        const campaigns = await db.query.dripCampaigns.findMany({
            where: and(
                eq(dripCampaigns.teamId, teamId),
                eq(dripCampaigns.status, 'active')
            )
        });

        // Loop through campaigns and check if trigger matches the added tag
        for (const campaign of campaigns) {
            const config = campaign.triggerConfig as any;
            if (config && config.type === 'tag_added' && config.tagId && config.tagId.toString() === tagId.toString()) {
                console.log(`[DRIP TRIGGER] Enrolling contact ${contactId} in campaign ${campaign.id} for tag ${tagId}`);
                await enrollContact(campaign.id, contactId, 'tag_added');
            }
        }
    } catch (error) {
        console.error(`[DRIP TRIGGER] Failed to trigger campaigns for tag ${tagId} on contact ${contactId}:`, error);
    }
}

/**
 * Trigger active drip campaigns that listen for 'contact_created' event.
 */
export async function triggerDripCampaignsForNewContact(teamId: number, contactId: number) {
    try {
        const campaigns = await db.query.dripCampaigns.findMany({
            where: and(
                eq(dripCampaigns.teamId, teamId),
                eq(dripCampaigns.status, 'active')
            )
        });

        // Loop through campaigns and enrol if the trigger is 'contact_created'
        for (const campaign of campaigns) {
            const config = campaign.triggerConfig as any;
            if (config && config.type === 'contact_created') {
                console.log(`[DRIP TRIGGER] Enrolling new contact ${contactId} in campaign ${campaign.id}`);
                await enrollContact(campaign.id, contactId, 'contact_created');
            }
        }
    } catch (error) {
        console.error(`[DRIP TRIGGER] Failed to trigger contact_created campaigns for contact ${contactId}:`, error);
    }
}
