/**
 * Drip Campaign V3 — Core Execution Engine
 *
 * This is the stateless graph traversal engine. It is called by the
 * cron worker (/api/cron/drip) to advance each contact one step
 * through the campaign flow graph.
 */

import { db } from '@/lib/db/drizzle';
import { eq, and, inArray } from 'drizzle-orm';
import {
    dripCampaigns,
    dripCampaignSubscribers,
    dripMessageLogs,
    contacts,
    chats,
    contactTags,
    tags,
    messages,
    evolutionInstances,
} from '@/lib/db/schema';
import { sendEmbeddedMessage } from '@/lib/whatsapp/send-message';
import type {
    FlowGraph,
    FlowNode,
    FlowNodeData,
    GoalConfig,
    JourneyStatus,
    NodeExecutionResult,
} from '@/lib/drip/types';

const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL || 'http://localhost:8080';

/**
 * Send a WhatsApp message for a drip campaign step.
 * - For embedded (Meta Cloud API) instances: uses sendEmbeddedMessage
 * - For Baileys / manual (Evolution API) instances: uses Evolution sendText
 */
async function sendDripMessage(
    instanceId: number,
    toRemoteJid: string,
    payload: { messageType: 'custom'; text: string } | { messageType: 'template'; templateName: string; languageCode: string; components?: any[] },
): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const instance = await db.query.evolutionInstances.findFirst({
        where: eq(evolutionInstances.id, instanceId),
    });

    if (!instance) return { success: false, error: 'Instance not found' };

    if (instance.connectionType === 'embedded') {
        // ── Meta Cloud API path ──────────────────────────────
        if (payload.messageType === 'template') {
            return sendEmbeddedMessage(instanceId, toRemoteJid, {
                type: 'template',
                templateName: payload.templateName,
                languageCode: payload.languageCode,
                components: payload.components ?? [],
            });
        } else {
            return sendEmbeddedMessage(instanceId, toRemoteJid, {
                type: 'text',
                text: payload.text,
            });
        }
    } else {
        // ── Evolution API (Baileys / manual WABA) path ───────
        if (!instance.instanceName || !instance.accessToken) {
            return { success: false, error: 'Evolution instance missing name or access token' };
        }

        if (payload.messageType === 'template') {
            // Evolution API does not support template messages natively for Baileys;
            // fall back to sending the template name as plain text notification.
            return { success: false, error: 'Template messages are only supported on embedded (Meta Cloud API) instances' };
        }

        // Send plain text via Evolution API
        const phone = toRemoteJid.replace('@s.whatsapp.net', '').replace('@c.us', '');
        try {
            const res = await fetch(
                `${EVOLUTION_API_URL}/message/sendText/${instance.instanceName}`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'apikey': instance.accessToken,
                    },
                    body: JSON.stringify({ number: phone, text: payload.text }),
                },
            );
            const data = await res.json();
            if (!res.ok) {
                return { success: false, error: data?.message || `Evolution API error ${res.status}` };
            }
            return { success: true, messageId: data?.key?.id ?? 'evolution-ok' };
        } catch (err: unknown) {
            return { success: false, error: err instanceof Error ? err.message : String(err) };
        }
    }
}

// ── Helpers ───────────────────────────────────────────────

function calculateDelayDate(value: number, unit: string): Date {
    const d = new Date();
    if (unit === 'minutes') d.setMinutes(d.getMinutes() + value);
    else if (unit === 'hours') d.setHours(d.getHours() + value);
    else if (unit === 'days') d.setDate(d.getDate() + value);
    return d;
}

/**
 * Returns true if current time (in campaign's timezone) falls within the
 * configured time window. If no window is set, always returns true.
 */
function isInTimeWindow(windowStart?: string | null, windowEnd?: string | null, timezone = 'UTC'): boolean {
    if (!windowStart || !windowEnd) return true;
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: timezone });
    return timeStr >= windowStart && timeStr <= windowEnd;
}

/**
 * Calculate next window open time as a Date object.
 */
function nextWindowOpenTime(windowStart: string, timezone = 'UTC'): Date {
    const [h, m] = windowStart.split(':').map(Number);
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(h, m, 0, 0);
    // Simple approximation — for exact timezone math use date-fns-tz in a later iteration
    return tomorrow;
}

// ── Idempotency ───────────────────────────────────────────

async function hasAlreadySent(subscriberId: number, nodeId: string): Promise<boolean> {
    const key = `${subscriberId}:${nodeId}`;
    const existing = await db.query.dripMessageLogs.findFirst({
        where: eq(dripMessageLogs.idempotencyKey, key),
    });
    return !!existing;
}

async function logMessageResult(
    subscriberId: number,
    nodeId: string,
    status: 'sent' | 'failed' | 'skipped',
    messageId?: string,
    failedReason?: string,
) {
    const key = `${subscriberId}:${nodeId}`;
    // Upsert-safe: only insert if key doesn't exist
    try {
        await db.insert(dripMessageLogs).values({
            subscriberId,
            nodeId,
            idempotencyKey: key,
            status,
            messageId: messageId ?? null,
            failedReason: failedReason ?? null,
        }).onConflictDoNothing();
    } catch {
        // Key already exists — safe to ignore
    }
}

// ── Goal Evaluation ───────────────────────────────────────

async function evaluateGoal(
    contactId: number,
    goalConfig: GoalConfig,
): Promise<boolean> {
    if (!goalConfig || goalConfig.type === 'none') return false;

    if (goalConfig.type === 'tag_added' && goalConfig.tagId) {
        const existing = await db.query.contactTags.findFirst({
            where: and(
                eq(contactTags.contactId, contactId),
                eq(contactTags.tagId, goalConfig.tagId),
            ),
        });
        return !!existing;
    }

    // razorpay_payment goal is checked externally via webhook
    return false;
}

// ── Node Executors ────────────────────────────────────────

async function executeMessageNode(
    subscriberId: number,
    node: FlowNode,
    instanceId: number,
    contactRemoteJid: string,
): Promise<NodeExecutionResult> {
    if (await hasAlreadySent(subscriberId, node.id)) {
        return { success: true }; // Already sent, skip silently
    }

    const data = node.data as FlowNodeData;
    let result: { success: boolean; messageId?: string; error?: string };

    try {
        if (data.messageType === 'template' && data.templateName) {
            // Build template components from variable values
            const variableValues = data.templateVariableValues || {};
            const bodyParams = Object.values(variableValues).map(val => ({
                type: 'text',
                text: val,
            }));

            result = await sendDripMessage(instanceId, contactRemoteJid, {
                messageType: 'template',
                templateName: data.templateName,
                languageCode: data.templateLanguage || 'en',
                components: bodyParams.length > 0
                    ? [{ type: 'body', parameters: bodyParams }]
                    : [],
            });
        } else if (data.messageType === 'custom' && data.customText) {
            result = await sendDripMessage(instanceId, contactRemoteJid, {
                messageType: 'custom',
                text: data.customText,
            });
        } else {
            await logMessageResult(subscriberId, node.id, 'skipped');
            return { success: true };
        }

        if (result.success) {
            await logMessageResult(subscriberId, node.id, 'sent', result.messageId);
            // Update lastSentAt on subscriber
            await db.update(dripCampaignSubscribers)
                .set({ lastSentAt: new Date(), updatedAt: new Date() })
                .where(eq(dripCampaignSubscribers.id, subscriberId));
            return { success: true };
        } else {
            await logMessageResult(subscriberId, node.id, 'failed', undefined, result.error);
            console.error(`[DRIP] Message send failed for sub#${subscriberId} node ${node.id}: ${result.error}`);
            // On failure: log but continue the flow — never halt journey
            return { success: true, error: result.error };
        }
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        await logMessageResult(subscriberId, node.id, 'failed', undefined, msg);
        return { success: true, error: msg }; // still continue
    }
}

async function executeConditionNode(
    contactId: number,
    node: FlowNode,
): Promise<NodeExecutionResult> {
    const data = node.data as FlowNodeData;
    let conditionMet = false;

    if (data.conditionType === 'has_tag' && data.conditionTagId) {
        const tagRow = await db.query.contactTags.findFirst({
            where: and(
                eq(contactTags.contactId, contactId),
                eq(contactTags.tagId, parseInt(data.conditionTagId)),
            ),
        });
        conditionMet = !!tagRow;
    } else if (data.conditionType === 'has_replied') {
        // Check if contact sent any message after being enrolled
        const contact = await db.query.contacts.findFirst({
            where: eq(contacts.id, contactId),
            with: { chat: { columns: { id: true } } },
        });
        if (contact?.chat?.id) {
            const reply = await db.query.messages.findFirst({
                where: and(
                    eq(messages.chatId, contact.chat.id),
                    eq(messages.fromMe, false),
                ),
            });
            conditionMet = !!reply;
        }
    }

    return {
        success: true,
        conditionResult: conditionMet ? 'true' : 'false',
    };
}

async function executeActionNode(
    contactId: number,
    node: FlowNode,
): Promise<NodeExecutionResult> {
    const data = node.data as FlowNodeData;

    if (data.actionType === 'add_tag' && data.tagId) {
        const tagRow = await db.query.tags.findFirst({
            where: eq(tags.id, parseInt(data.tagId)),
        });
        if (tagRow) {
            await db.insert(contactTags)
                .values({ contactId, tagId: tagRow.id })
                .onConflictDoNothing();
        }
    } else if (data.actionType === 'remove_tag' && data.tagId) {
        await db.delete(contactTags)
            .where(and(
                eq(contactTags.contactId, contactId),
                eq(contactTags.tagId, parseInt(data.tagId)),
            ));
    } else if (data.actionType === 'stop_campaign') {
        return { success: true, shouldStop: true };
    }

    return { success: true };
}

// ── Graph Traversal ───────────────────────────────────────

async function getNextNodes(
    flow: FlowGraph,
    currentNodeId: string,
    conditionResult?: 'true' | 'false',
): Promise<FlowNode[]> {
    const outEdges = flow.edges.filter(e => {
        if (e.source !== currentNodeId) return false;
        // For condition nodes, match the specific handle
        if (conditionResult && e.sourceHandle && e.sourceHandle !== conditionResult) return false;
        return true;
    });

    return outEdges
        .map(e => flow.nodes.find(n => n.id === e.target))
        .filter((n): n is FlowNode => !!n);
}

// ── Main Executor ─────────────────────────────────────────

/**
 * Advance a subscriber one step through the flow graph.
 * Called by the cron worker for each subscriber where nextExecuteAt <= now.
 */
export async function advanceSubscriber(subscriberId: number): Promise<void> {
    const sub = await db.query.dripCampaignSubscribers.findFirst({
        where: eq(dripCampaignSubscribers.id, subscriberId),
        with: {
            dripCampaign: true,
            contact: {
                with: {
                    chat: { columns: { remoteJid: true } },
                },
            },
        },
    });

    if (!sub || sub.status !== 'running') return;

    const campaign = sub.dripCampaign;
    const flow = campaign.flowData as unknown as FlowGraph;
    if (!flow?.nodes?.length) return;

    const currentNodeId = sub.currentNodeId;
    const instanceId = campaign.instanceId;
    const contactRemoteJid = (sub.contact as any).chat?.remoteJid;

    if (!contactRemoteJid) {
        console.error(`[DRIP] No remoteJid for contact ${sub.contactId}`);
        return;
    }

    // Time window check
    if (!isInTimeWindow(campaign.timeWindowStart, campaign.timeWindowEnd, campaign.timezone)) {
        const nextTime = nextWindowOpenTime(campaign.timeWindowStart ?? '09:00', campaign.timezone);
        await db.update(dripCampaignSubscribers)
            .set({ nextExecuteAt: nextTime, updatedAt: new Date() })
            .where(eq(dripCampaignSubscribers.id, subscriberId));
        return;
    }

    // Find current node
    const currentNode = flow.nodes.find(n => n.id === currentNodeId);

    let conditionResult: 'true' | 'false' | undefined;
    let shouldStop = false;

    if (currentNode) {
        let execResult: NodeExecutionResult = { success: true };

        if (currentNode.type === 'message') {
            execResult = await executeMessageNode(sub.id, currentNode, instanceId, contactRemoteJid);
        } else if (currentNode.type === 'condition') {
            execResult = await executeConditionNode(sub.contactId, currentNode);
            conditionResult = execResult.conditionResult;
        } else if (currentNode.type === 'action') {
            execResult = await executeActionNode(sub.contactId, currentNode);
            shouldStop = execResult.shouldStop ?? false;
        } else if (currentNode.type === 'end') {
            shouldStop = true;
        }

        if (shouldStop) {
            await db.update(dripCampaignSubscribers)
                .set({ status: 'stopped', updatedAt: new Date() })
                .where(eq(dripCampaignSubscribers.id, subscriberId));
            return;
        }
    }

    // Goal check after node execution
    if (campaign.goalConfig) {
        const goal = campaign.goalConfig as unknown as GoalConfig;
        const goalMet = await evaluateGoal(sub.contactId, goal);
        if (goalMet) {
            const newStatus: JourneyStatus = goal.action === 'stop' ? 'goal_achieved' : 'running';
            const jumpNodeId = goal.action === 'jump' ? goal.jumpNodeId : undefined;
            await db.update(dripCampaignSubscribers)
                .set({
                    status: goal.action === 'stop' ? newStatus : sub.status,
                    goalAchievedAt: new Date(),
                    currentNodeId: jumpNodeId ?? sub.currentNodeId,
                    nextExecuteAt: jumpNodeId ? new Date() : null,
                    updatedAt: new Date(),
                })
                .where(eq(dripCampaignSubscribers.id, subscriberId));
            return;
        }
    }

    // Advance to next node(s)
    if (!currentNodeId) {
        // First execution — find trigger node and move past it
        const triggerNode = flow.nodes.find(n => n.type === 'trigger');
        if (!triggerNode) return;
        const nextNodes = await getNextNodes(flow, triggerNode.id);
        await scheduleNextNode(sub.id, nextNodes[0] ?? null, campaign);
    } else {
        const nextNodes = await getNextNodes(flow, currentNodeId, conditionResult);
        await scheduleNextNode(sub.id, nextNodes[0] ?? null, campaign);
    }
}

async function scheduleNextNode(
    subscriberId: number,
    nextNode: FlowNode | null,
    campaign: { timeWindowStart?: string | null; timeWindowEnd?: string | null; timezone: string },
): Promise<void> {
    if (!nextNode) {
        // No more nodes — flow complete
        await db.update(dripCampaignSubscribers)
            .set({ status: 'completed', nextExecuteAt: null, updatedAt: new Date() })
            .where(eq(dripCampaignSubscribers.id, subscriberId));
        return;
    }

    if (nextNode.type === 'delay') {
        const data = nextNode.data as FlowNodeData;
        const val = parseInt(data.delayValue ?? '1') || 1;
        const unit = data.delayUnit ?? 'hours';
        const executeAt = calculateDelayDate(val, unit);

        await db.update(dripCampaignSubscribers)
            .set({
                currentNodeId: nextNode.id,
                nextExecuteAt: executeAt,
                updatedAt: new Date(),
            })
            .where(eq(dripCampaignSubscribers.id, subscriberId));
    } else if (nextNode.type === 'end') {
        await db.update(dripCampaignSubscribers)
            .set({ status: 'completed', nextExecuteAt: null, updatedAt: new Date() })
            .where(eq(dripCampaignSubscribers.id, subscriberId));
    } else {
        // Immediate node — execute right now
        await db.update(dripCampaignSubscribers)
            .set({
                currentNodeId: nextNode.id,
                nextExecuteAt: new Date(), // execute immediately on next cron tick
                updatedAt: new Date(),
            })
            .where(eq(dripCampaignSubscribers.id, subscriberId));
    }
}

// ── Enrollment ────────────────────────────────────────────

/**
 * Enroll a contact into a campaign from the trigger node.
 * Handles re-entry check based on campaign.reEntryDays.
 */
export async function enrollContact(
    campaignId: number,
    contactId: number,
    conversionSource = 'manual',
): Promise<{ enrolled: boolean; reason?: string }> {
    const campaign = await db.query.dripCampaigns.findFirst({
        where: eq(dripCampaigns.id, campaignId),
    });

    if (!campaign || campaign.status !== 'active') {
        return { enrolled: false, reason: 'Campaign not active' };
    }

    const flow = campaign.flowData as unknown as FlowGraph;
    if (!flow?.nodes?.length) {
        return { enrolled: false, reason: 'No flow configured' };
    }

    // Re-entry check
    const existing = await db.query.dripCampaignSubscribers.findFirst({
        where: and(
            eq(dripCampaignSubscribers.dripCampaignId, campaignId),
            eq(dripCampaignSubscribers.contactId, contactId),
        ),
        // Get the most recent
    });

    if (existing) {
        if (campaign.reEntryDays === 0) {
            return { enrolled: false, reason: 'Re-entry disabled' };
        }
        const daysSinceStart = (Date.now() - existing.startedAt.getTime()) / (1000 * 60 * 60 * 24);
        if (daysSinceStart < campaign.reEntryDays) {
            return { enrolled: false, reason: `Re-entry allowed after ${campaign.reEntryDays} days` };
        }
        // Allow re-entry — mark old subscription as stopped
        await db.update(dripCampaignSubscribers)
            .set({ status: 'stopped', updatedAt: new Date() })
            .where(eq(dripCampaignSubscribers.id, existing.id));
    }

    const triggerNode = flow.nodes.find(n => n.type === 'trigger');
    if (!triggerNode) return { enrolled: false, reason: 'No trigger node in flow' };

    // Find first node after trigger
    const firstEdge = flow.edges.find(e => e.source === triggerNode.id);
    const firstNode = firstEdge ? flow.nodes.find(n => n.id === firstEdge.target) : null;

    const initialNodeId = firstNode?.id ?? triggerNode.id;
    const isDelay = firstNode?.type === 'delay';
    const delayData = firstNode?.data as FlowNodeData | undefined;

    const nextExecuteAt = isDelay
        ? calculateDelayDate(parseInt(delayData?.delayValue ?? '1'), delayData?.delayUnit ?? 'hours')
        : new Date();

    await db.insert(dripCampaignSubscribers).values({
        dripCampaignId: campaignId,
        contactId,
        status: 'running',
        currentNodeId: initialNodeId,
        nextExecuteAt,
        conversionSource,
        state: {},
    });

    return { enrolled: true };
}

// ── Legacy compatibility (keep old export names working) ──

/**
 * @deprecated Use advanceSubscriber() instead
 */
export async function executeNode(subscriberId: number, _nodeId: string): Promise<void> {
    return advanceSubscriber(subscriberId);
}
