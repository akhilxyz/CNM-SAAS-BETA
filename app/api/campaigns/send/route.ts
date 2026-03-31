import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { campaigns, campaignLeads, evolutionInstances, wabaTemplates, teams, whatsappTokenLogs } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';

export async function POST(request: Request) {
    try {
        const { campaignId, cronSecret } = await request.json();

        let teamId: number | undefined;

        if (cronSecret === process.env.CRON_SECRET && process.env.CRON_SECRET) {
            // Authorized via cron
        } else {
            const team = await getTeamForUser();
            if (!team) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
            teamId = team.id;
        }

        const campaignConditions: any[] = [eq(campaigns.id, parseInt(campaignId))];
        if (teamId) {
            campaignConditions.push(eq(campaigns.teamId, teamId));
        }

        const campaign = await db.query.campaigns.findFirst({
            where: and(...campaignConditions),
            with: {
                template: true,
                instance: true
            }
        });

        if (!campaign || !campaign.template || !campaign.instance) {
            return NextResponse.json({ error: 'Campaign invalid' }, { status: 404 });
        }

        const isEmbedded = campaign.instance.connectionType === 'embedded';
        let teamRow = null;
        let tokenBalance = 0;

        if (isEmbedded) {
            teamRow = await db.query.teams.findFirst({
                where: eq(teams.id, campaign.teamId),
            });
            tokenBalance = teamRow ? (teamRow.totalTokens - Number(teamRow.tokenUsed)) : 0;

            if (tokenBalance <= 0) {
                return NextResponse.json({ error: 'Insufficient tokens to start campaign.' }, { status: 402 });
            }
        }

        let sentCount = 0;
        let failedCount = 0;
        let hasMoreLeads = true;

        await db.update(campaigns).set({ status: 'PROCESSING' }).where(eq(campaigns.id, campaign.id));

        while (hasMoreLeads) {
            const leads = await db.query.campaignLeads.findMany({
                where: and(eq(campaignLeads.campaignId, campaign.id), eq(campaignLeads.status, 'PENDING')),
                limit: 50
            });

            if (leads.length === 0) {
                hasMoreLeads = false;
                break;
            }

            for (const lead of leads) {
                if (isEmbedded && tokenBalance <= 0) {
                    await db.update(campaignLeads)
                        .set({ status: 'FAILED', error: 'Insufficient tokens' })
                        .where(and(eq(campaignLeads.campaignId, campaign.id), eq(campaignLeads.status, 'PENDING')));
                    hasMoreLeads = false;
                    break;
                }

                try {
                    const dbComponents = campaign.template.components as any[];
                    const payloadComponents = [];

                    for (const comp of dbComponents) {
                        if (comp.type === 'HEADER' && ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(comp.format)) {
                            const vars = (lead.variables as Record<string, string>) || {};
                            const mediaValue = vars['header_url'];
                            if (mediaValue) {
                                payloadComponents.push({
                                    type: 'header',
                                    parameters: [
                                        {
                                            type: comp.format.toLowerCase(),
                                            [comp.format.toLowerCase()]: {
                                                link: mediaValue
                                            }
                                        }
                                    ]
                                });
                            }
                        }

                        if (comp.type === 'BODY') {
                            const params = [];

                            if (lead.variables) {
                                const vars = lead.variables as Record<string, string>;

                                const textMatch = comp.text.match(/\{\{(\d+)\}\}/g);
                                if (textMatch) {
                                    const expectedCount = textMatch.length;
                                    for (let i = 1; i <= expectedCount; i++) {
                                        const val = vars[i.toString()] || vars[Object.keys(vars)[i - 1]] || "";
                                        params.push({ type: 'text', text: val });
                                    }
                                }
                            }

                            if (params.length > 0) {
                                payloadComponents.push({
                                    type: 'body',
                                    parameters: params
                                });
                            }
                        }
                    }

                    const metaPayload = {
                        messaging_product: "whatsapp",
                        to: lead.phone.replace('@s.whatsapp.net', '').replace(/\D/g, ''),
                        type: "template",
                        template: {
                            name: campaign.template.name,
                            language: { code: campaign.template.language },
                            components: payloadComponents.length > 0 ? payloadComponents : undefined
                        }
                    };

                    const response = await fetch(
                        `https://graph.facebook.com/v21.0/${campaign.instance.metaPhoneNumberId}/messages`,
                        {
                            method: 'POST',
                            headers: {
                                'Authorization': `Bearer ${campaign.instance.metaToken}`,
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify(metaPayload)
                        }
                    );

                    if (response.ok) {
                        await db.update(campaignLeads).set({ status: 'SENT' }).where(eq(campaignLeads.id, lead.id));
                        sentCount++;

                        if (isEmbedded) {
                            tokenBalance--;
                            await db.transaction(async (tx) => {
                                await tx.update(teams)
                                    .set({
                                        tokenUsed: sql`${teams.tokenUsed} + 1`,
                                        updatedAt: new Date(),
                                    })
                                    .where(eq(teams.id, campaign.teamId));

                                await tx.insert(whatsappTokenLogs).values({
                                    teamId: campaign.teamId,
                                    instanceId: campaign.instanceId,
                                    toNumber: lead.phone,
                                    messageType: 'campaign',
                                    tokensUsed: 1,
                                });
                            });
                        }
                    } else {
                        const err = await response.json();

                        const errorObj = err.error || {};
                        const techMessage = errorObj.message || 'Unknown Meta error';
                        const userMessage = errorObj.error_user_msg;
                        const finalError = userMessage ? `${techMessage} - ${userMessage}` : techMessage;

                        await db.update(campaignLeads).set({ status: 'FAILED', error: finalError }).where(eq(campaignLeads.id, lead.id));
                        failedCount++;
                    }

                    await new Promise(r => setTimeout(r, 100));

                } catch (e: any) {
                    await db.update(campaignLeads).set({ status: 'FAILED', error: e.message }).where(eq(campaignLeads.id, lead.id));
                    failedCount++;
                }
            }

        } // End while loop

        // Only mark completed if there are no more pending leads after processing
        const remainingLeads = await db.query.campaignLeads.findMany({
            where: and(eq(campaignLeads.campaignId, campaign.id), eq(campaignLeads.status, 'PENDING')),
            limit: 1
        });

        if (remainingLeads.length === 0) {
            await db.update(campaigns).set({
                status: 'COMPLETED',
                sentCount: sql`${campaigns.sentCount} + ${sentCount}`,
                failedCount: sql`${campaigns.failedCount} + ${failedCount}`
            }).where(eq(campaigns.id, campaign.id));
        } else {
            await db.update(campaigns).set({
                sentCount: sql`${campaigns.sentCount} + ${sentCount}`,
                failedCount: sql`${campaigns.failedCount} + ${failedCount}`
                // Leave status as PROCESSING, it timed out or hit limits, next cron can pick it up
            }).where(eq(campaigns.id, campaign.id));
        }

        return NextResponse.json({ success: true, sent: sentCount, failed: failedCount });

    } catch (error: any) {
        console.error(error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}