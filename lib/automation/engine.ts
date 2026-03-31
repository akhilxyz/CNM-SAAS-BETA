import { db } from '@/lib/db/drizzle';
import {
    automations,
    automationSessions,
    contacts,
    contactTags,
    messages,
    evolutionInstances,
    aiSessions,
    chats,
    teams,
    whatsappTokenLogs,
} from '@/lib/db/schema';
import { eq, and, or, isNull, sql } from 'drizzle-orm';
import { Node, Edge } from '@xyflow/react';
import fs from 'fs/promises';
import { pusherServer } from '@/lib/pusher-server';

const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL || "http://localhost:8080";
const GRAPH_API_URL = "https://graph.facebook.com";
const GRAPH_API_VERSION = "v21.0";

/**
 * Best-effort WA token deduction for automation flows.
 *
 * Rules implemented here:
 * - Only applies when a team exists.
 * - Never blocks sending: if there is no balance/row, this is a no-op.
 * - Deducts exactly 1 token per successfully sent automation message.
 */
async function deductAutomationToken(teamId: number, messageType: string, toNumber?: string | null) {
    const team = await db.query.teams.findFirst({
        where: eq(teams.id, teamId),
    });

    if (!team) {
        return;
    }

    const currentUsed = Number(team.tokenUsed);
    if (team.totalTokens - currentUsed <= 0) {
        return;
    }

    try {
        await db.transaction(async (tx) => {
            await tx
                .update(teams)
                .set({
                    tokenUsed: sql`${teams.tokenUsed} + 1`,
                    updatedAt: new Date(),
                })
                .where(eq(teams.id, teamId));

            await tx.insert(whatsappTokenLogs).values({
                teamId,
                instanceId: null,
                toNumber: toNumber ? toNumber.replace('@s.whatsapp.net', '') : null,
                messageType,
                tokensUsed: 1,
            });
        });
    } catch (error: any) {
        console.error(`[ENGINE] Error in deductAutomationToken for teamId ${teamId}:`, error);
    }
}

/**
 * Check whether automation sending should be allowed for the given team.
 *
 * - If there is NO row, we treat tokens as not enabled/blocked.
 * - If there IS a row and balance <= 0, we block automation sends.
 */
async function hasAutomationTokens(teamId: number): Promise<boolean> {
    const team = await db.query.teams.findFirst({
        where: eq(teams.id, teamId),
    });

    if (!team) {
        return false;
    }

    const currentUsed = Number(team.tokenUsed);
    if (team.totalTokens - currentUsed <= 0) {
        console.warn(`[TOKENS] Team ${teamId} has no tokens remaining or team missing. Blocking automation send.`);
        return false;
    }

    return true;
}

type FlowData = {
    nodes: Node[];
    edges: Edge[];
};

type StartNodeData = {
    triggerType: 'exact_match' | 'contains' | 'first_message' | 'fallback';
    keywords?: string[];
    conditions?: {
        funnelStageId?: string;
        tagId?: string;
        assignedUserId?: string;
    }
};

type InstanceConfig = {
    instanceName: string;
    accessToken: string;
    metaToken?: string | null;
    metaPhoneNumberId?: string | null;
    connectionType?: string;
};

function replaceVariables(text: string, variables: Record<string, any> | null): string {
    if (!text || !variables) return text;
    return text.replace(/\{\{(\w+)\}\}/g, (_, key) => {
        return variables[key] || "";
    });
}

async function fileToBase64(filePath: string): Promise<string | null> {
    try {
        const fileBuffer = await fs.readFile(filePath);
        return fileBuffer.toString('base64');
    } catch (error) {
        return null;
    }
}

export async function processAutomation(
    teamId: number,
    chatId: number,
    remoteJid: string,
    incomingText: string,
    instanceData: { instanceName: string; accessToken: string },
    instanceId: number
): Promise<boolean> {
    const text = incomingText.trim();
    console.log(`[ENGINE] processAutomation called: text="${text}" instanceId=${instanceId} teamId=${teamId} chatId=${chatId}`);

    const instance = await db.query.evolutionInstances.findFirst({
        where: eq(evolutionInstances.id, instanceId),
        columns: { accessToken: true, instanceName: true, metaToken: true, metaPhoneNumberId: true, connectionType: true }
    });

    if (!instance || !instance.accessToken) {
        console.log(`[ENGINE] FAIL: instance not found or no accessToken for id=${instanceId}`);
        return false;
    }

    const config: InstanceConfig = {
        accessToken: instance.accessToken,
        instanceName: instance.instanceName,
        metaToken: instance.metaToken,
        metaPhoneNumberId: instance.metaPhoneNumberId,
        connectionType: instance.connectionType
    };

    let session = await db.query.automationSessions.findFirst({
        where: and(
            eq(automationSessions.chatId, chatId),
            eq(automationSessions.status, 'active')
        ),
        with: { automation: true }
    });

    if (session) {
        const lastUpdate = session.updatedAt.getTime();
        const now = Date.now();
        // Expire sessions after 24 hours of inactivity (24 * 60 * 60 * 1000)
        if (now - lastUpdate > 86400000) {
            console.log(`[ENGINE] Session ${session.id} expired (inactive for 24 hours). Closing.`);
            await db.update(automationSessions).set({ status: 'completed' }).where(eq(automationSessions.id, session.id));
            await pusherServer.trigger(`team-${teamId}`, 'chat-status-update', {
                chatId, type: 'automation', status: 'completed'
            });
            session = undefined;
        }
    }

    // If the automation has a specific instanceId, enforce it. If it's null, treat as "any instance".
    if (session && session.automation.instanceId && session.automation.instanceId !== instanceId) {
        console.log(`[ENGINE] FAIL: session instanceId mismatch (session.auto.instanceId=${session.automation.instanceId} vs ${instanceId})`);
        return false;
    }

    if (!session) {
        const activeAutomations = await db.query.automations.findMany({
            where: and(
                eq(automations.teamId, teamId),
                eq(automations.isActive, true),
                // Prefer automations bound to this instance, but also allow legacy/global flows with null instanceId
                or(eq(automations.instanceId, instanceId), isNull(automations.instanceId))
            )
        });

        if (activeAutomations.length === 0) {
            console.log(`[ENGINE] FAIL: no active automations for teamId=${teamId} instanceId=${instanceId}`);
            return false;
        }

        const contactData = await db.query.contacts.findFirst({
            where: eq(contacts.chatId, chatId),
            with: { contactTags: true }
        });

        const messageCount = await db.$count(messages, eq(messages.chatId, chatId));
        const isFirstMessage = messageCount <= 1;

        let matchedAutomation = null;
        let fallbackAutomation = null;

        for (const automation of activeAutomations) {

            const nodes = automation.nodes as Node[];
            const startNode = nodes.find(n => n.type === 'start');
            if (!startNode) continue;

            const data = startNode.data as unknown as StartNodeData;

            if (data.conditions) {
                if (data.conditions.funnelStageId && (!contactData || contactData.funnelStageId?.toString() !== data.conditions.funnelStageId)) continue;
                if (data.conditions.assignedUserId && (!contactData || contactData.assignedUserId?.toString() !== data.conditions.assignedUserId)) continue;
                if (data.conditions.tagId && (!contactData || !contactData.contactTags.some(ct => ct.tagId.toString() === data.conditions?.tagId))) continue;
            }

            const keywords = data.keywords || [];
            let isMatch = false;

            switch (data.triggerType) {
                case 'exact_match': if (keywords.some(k => k.toLowerCase() === text.toLowerCase())) isMatch = true; break;
                case 'contains': if (keywords.some(k => text.toLowerCase().includes(k.toLowerCase()))) isMatch = true; break;
                case 'first_message': if (isFirstMessage) isMatch = true; break;
                case 'fallback': fallbackAutomation = automation; break;
                default: if (keywords.length > 0 && keywords.some(k => text.toLowerCase().includes(k.toLowerCase()))) isMatch = true;
            }

            if (isMatch) { matchedAutomation = automation; break; }
        }

        const finalAutomation = matchedAutomation || fallbackAutomation;

        if (finalAutomation) {
            const flow = { nodes: finalAutomation.nodes as Node[], edges: finalAutomation.edges as Edge[] };
            const startNode = flow.nodes.find(n => n.type === 'start');

            if (startNode) {
                const [newSession] = await db.insert(automationSessions).values({
                    teamId, automationId: finalAutomation.id, chatId, currentNodeId: startNode.id, status: 'active'
                }).returning();

                session = { ...newSession, automation: finalAutomation } as any;

                await pusherServer.trigger(`team-${teamId}`, 'chat-status-update', {
                    chatId, type: 'automation', status: 'active'
                });

                const edge = flow.edges.find(e => e.source === startNode.id);
                if (edge) {
                    await executeStep(session!, flow, edge.target, text, config, remoteJid, teamId, chatId);
                }
                return true;
            }
        }
        return false;
    }

    const flow = {
        nodes: session.automation.nodes as Node[],
        edges: session.automation.edges as Edge[]
    };

    const currentNode = flow.nodes.find(n => n.id === session?.currentNodeId);

    if (!currentNode) return false;

    let nextNodeId: string | undefined;

    const normalizedText = text.toLowerCase().trim();
    if (normalizedText === 'exit' || normalizedText === 'exit flow' || normalizedText === 'stop') {
        await db.update(automationSessions).set({ status: 'completed' }).where(eq(automationSessions.id, session.id));
        await pusherServer.trigger(`team-${teamId}`, 'chat-status-update', {
            chatId, type: 'automation', status: 'completed'
        });
        await sendEvolutionMessage(config, remoteJid, "sendText", {
            text: "You have exited the flow."
        }, teamId, chatId);
        return true;
    }

    if (currentNode.type === 'collect') {
        const variableName = currentNode.data.variable as string;
        if (variableName) {
            const currentVars = (session.variables as Record<string, string>) || {};
            const newVars = { ...currentVars, [variableName]: text };

            await db.update(automationSessions)
                .set({ variables: newVars, updatedAt: new Date() })
                .where(eq(automationSessions.id, session.id));

            session.variables = newVars;
        }
        const edge = flow.edges.find(e => e.source === currentNode.id);
        nextNodeId = edge?.target;
    }
    else if (currentNode.type === 'options' || currentNode.type === 'button_message' || currentNode.type === 'list_message') {
        let selectedEdge: Edge | undefined;
        let isValidSelection = false;

        if (currentNode.type === 'options') {
            const options = (currentNode.data.options as string[]) || [];
            let selectedIndex = -1;

            if (!isNaN(Number(text)) && Number(text) > 0 && Number(text) <= options.length) {
                selectedIndex = Number(text) - 1;
            } else {
                selectedIndex = options.findIndex(opt => opt.toLowerCase() === text.toLowerCase());
            }

            if (selectedIndex !== -1) {
                isValidSelection = true;
                const handleId = `option-${selectedIndex}`;
                selectedEdge = flow.edges.find(e => e.source === currentNode.id && e.sourceHandle === handleId);
            }
        }
        else if (currentNode.type === 'button_message') {
            const buttons = (currentNode.data.buttons as any[]) || [];
            // text: user typed the button label, value: the configured value, id: the Evolution API button ID reply
            const buttonIndex = buttons.findIndex(b =>
                b.text?.toLowerCase() === text.toLowerCase() ||
                b.value === text ||
                b.id === text ||
                b.value?.toLowerCase() === text.toLowerCase()
            );
            if (buttonIndex !== -1) {
                isValidSelection = true;
                const handleId = `btn-${buttons[buttonIndex].id || buttonIndex}`;
                selectedEdge = flow.edges.find(e => e.source === currentNode.id && e.sourceHandle === handleId);
            }
        }
        else if (currentNode.type === 'list_message') {
            const items = (currentNode.data.items as any[]) || [];
            // Match by title text, rowId (what Evolution API sends back), or configured id
            const itemIndex = items.findIndex(i =>
                i.title?.toLowerCase() === text.toLowerCase() ||
                i.rowId === text ||
                i.id === text
            );
            if (itemIndex !== -1) {
                isValidSelection = true;
                const handleId = `list-${items[itemIndex].id || itemIndex}`;
                selectedEdge = flow.edges.find(e => e.source === currentNode.id && e.sourceHandle === handleId);
            }
        }

        if (selectedEdge) {
            nextNodeId = selectedEdge.target;
        } else if (isValidSelection) {
            await db.update(automationSessions).set({ status: 'completed' }).where(eq(automationSessions.id, session.id));
            await pusherServer.trigger(`team-${teamId}`, 'chat-status-update', {
                chatId, type: 'automation', status: 'completed'
            });
            return true;
        } else {
            // Invalid selection in existing session.
            // Check if this message triggers a NEW automation (or restarts this one).
            const activeAutomations = await db.query.automations.findMany({
                where: and(
                    eq(automations.teamId, teamId),
                    eq(automations.isActive, true),
                    or(eq(automations.instanceId, instanceId), isNull(automations.instanceId))
                )
            });

            const contactData = await db.query.contacts.findFirst({
                where: eq(contacts.chatId, chatId),
                with: { contactTags: true }
            });

            const messageCount = await db.$count(messages, eq(messages.chatId, chatId));
            const isFirstMessage = messageCount <= 1;

            let matchedAutomation = null;
            for (const automation of activeAutomations) {
                const nodes = automation.nodes as Node[];
                const startNode = nodes.find(n => n.type === 'start');
                if (!startNode) continue;
                const data = startNode.data as unknown as StartNodeData;
                const keywords = data.keywords || [];
                let isMatch = false;

                switch (data.triggerType) {
                    case 'exact_match': if (keywords.some(k => k.toLowerCase() === text.toLowerCase())) isMatch = true; break;
                    case 'contains': if (keywords.some(k => text.toLowerCase().includes(k.toLowerCase()))) isMatch = true; break;
                    case 'first_message': if (isFirstMessage) isMatch = true; break;
                    default: if (keywords.length > 0 && keywords.some(k => text.toLowerCase().includes(k.toLowerCase()))) isMatch = true;
                }
                if (isMatch) { matchedAutomation = automation; break; }
            }

            if (matchedAutomation) {
                // Complete old session and return let the next part of processAutomation not happen
                await db.update(automationSessions).set({ status: 'completed' }).where(eq(automationSessions.id, session.id));
                console.log(`[ENGINE] Invalid option matched a NEW trigger. Restarting with automation ${matchedAutomation.id}`);
                // Instead of recursion, we just return false so the webhook calls us again?
                // Actually, if we return false, the webhook will see it's NOT handled by automation and might call AI.
                // It's better to just recurse once or re-call processAutomation.
                return await processAutomation(teamId, chatId, remoteJid, incomingText, instanceData, instanceId);
            }

            const bodyText = "Invalid option. Please try again or exit the flow.";
            const exitButtons = [
                {
                    id: "exit",
                    text: "Exit Flow"
                }
            ];
            if ((config.connectionType === 'embedded' || (config.metaToken && config.metaPhoneNumberId)) && config.metaToken && config.metaPhoneNumberId) {
                const interactivePayload = {
                    type: "interactive",
                    interactive: {
                        type: "button",
                        body: { text: bodyText },
                        action: {
                            buttons: exitButtons.map(b => ({
                                type: "reply",
                                reply: { id: b.id, title: b.text }
                            }))
                        }
                    }
                };
                await sendMetaMessage(config, remoteJid, interactivePayload, teamId, chatId);
            } else {
                // For manual connections, try sendInteractive but it will fall back to text if it fails
                const interactiveObject = {
                    body: { text: bodyText },
                    type: "button",
                    action: {
                        buttons: exitButtons.map(b => ({
                            type: "reply",
                            reply: { id: b.id, title: b.text }
                        }))
                    }
                };
                await sendEvolutionMessage(config, remoteJid, "sendInteractive", interactiveObject, teamId, chatId);
            }
            return true;
        }
    }
    else {
        const edge = flow.edges.find(e => e.source === currentNode.id);
        nextNodeId = edge?.target;
    }

    if (nextNodeId) {
        await executeStep(session, flow, nextNodeId, text, config, remoteJid, teamId, chatId);
        return true;
    }

    return false;
}

async function executeStep(
    session: typeof automationSessions.$inferSelect,
    flow: FlowData,
    nodeId: string,
    input: string,
    instance: InstanceConfig,
    remoteJid: string,
    teamId: number,
    chatId: number
) {
    const nextNode = flow.nodes.find(n => n.id === nodeId);
    const variables = (session.variables as Record<string, string>) || {};

    await db.update(automationSessions)
        .set({ currentNodeId: nodeId, updatedAt: new Date() })
        .where(eq(automationSessions.id, session.id));

    const updatedSession = { ...session, currentNodeId: nodeId };

    console.log(`[ENGINE] Executing node: id=${nodeId}, type=${nextNode?.type}`);

    if (!nextNode) {
        console.warn(`[ENGINE] Node ${nodeId} not found in flow components.`);
        await db.update(automationSessions).set({ status: 'completed' }).where(eq(automationSessions.id, session.id));
        await pusherServer.trigger(`team-${teamId}`, 'chat-status-update', {
            chatId, type: 'automation', status: 'completed'
        });
        return;
    }

    if (nextNode.type === 'end') {
        await db.update(automationSessions)
            .set({ status: 'completed', updatedAt: new Date() })
            .where(eq(automationSessions.id, session.id));

        await pusherServer.trigger(`team-${teamId}`, 'chat-status-update', {
            chatId, type: 'automation', status: 'completed'
        });
        return;
    }

    if (nextNode.type === 'delay') {
        const seconds = Number(nextNode.data.seconds) || 2;
        await new Promise(resolve => setTimeout(resolve, seconds * 1000));
        await moveToNextAuto(updatedSession, flow, nextNode.id, instance, remoteJid, teamId, chatId);
    }
    else if (nextNode.type === 'save_contact') {
        await processSaveContact(nextNode, updatedSession, teamId, chatId);
        await moveToNextAuto(updatedSession, flow, nextNode.id, instance, remoteJid, teamId, chatId);
    }
    else if (nextNode.type === 'message' || nextNode.type === 'options') {
        await processTextOutput(nextNode, instance, remoteJid, teamId, chatId, variables);
        if (nextNode.type === 'message') {
            await moveToNextAuto(updatedSession, flow, nextNode.id, instance, remoteJid, teamId, chatId);
        }
    }
    else if (nextNode.type === 'media') {
        await processMediaOutput(nextNode, instance, remoteJid, teamId, chatId, variables);
        await moveToNextAuto(updatedSession, flow, nextNode.id, instance, remoteJid, teamId, chatId);
    }
    else if (nextNode.type === 'collect') {
        let text = nextNode.data.label as string;
        text = replaceVariables(text, variables);
        await sendEvolutionMessage(instance, remoteJid, "sendText", { text: text }, teamId, chatId);
    }
    else if (nextNode.type === 'button_message' || nextNode.type === 'list_message') {
        await processMetaInteractiveOutput(nextNode, instance, remoteJid, teamId, chatId, variables);
    }
    else if (nextNode.type === 'call_to_action') {
        const body = replaceVariables(nextNode.data.bodyText as string || '', variables);
        const footer = nextNode.data.footerText as string;
        const btnText = nextNode.data.buttonText as string || "Visit";
        const url = replaceVariables(nextNode.data.url as string || '', variables);

        let finalMsg = `${body}`;
        if (url) finalMsg += `\n\n🔗 ${btnText}: ${url}`;
        if (footer) finalMsg += `\n\n_${footer}_`;

        await sendEvolutionMessage(instance, remoteJid, "sendText", { text: finalMsg }, teamId, chatId);
        await moveToNextAuto(updatedSession, flow, nextNode.id, instance, remoteJid, teamId, chatId);
    }
    else if (nextNode.type === 'ai_control') {
        const action = nextNode.data.action as string || 'active';

        const existingAiSession = await db.query.aiSessions.findFirst({
            where: eq(aiSessions.chatId, chatId)
        });

        if (existingAiSession) {
            await db.update(aiSessions)
                .set({ status: action, updatedAt: new Date() })
                .where(eq(aiSessions.id, existingAiSession.id));
        } else {
            await db.insert(aiSessions).values({
                chatId,
                status: action,
                history: []
            });
        }

        await pusherServer.trigger(`team-${teamId}`, 'chat-status-update', {
            chatId, type: 'ai', status: action
        });

        await moveToNextAuto(updatedSession, flow, nextNode.id, instance, remoteJid, teamId, chatId);
    }
}

async function moveToNextAuto(session: any, flow: FlowData, currentNodeId: string, instance: InstanceConfig, remoteJid: string, teamId: number, chatId: number) {
    console.log(`[ENGINE] Moving to next node from ${currentNodeId}`);
    const edge = flow.edges.find(e => e.source === currentNodeId);
    if (edge) {
        console.log(`[ENGINE] Found edge: from=${edge.source} to=${edge.target}`);
        await new Promise(r => setTimeout(r, 500));
        await executeStep(session, flow, edge.target, '', instance, remoteJid, teamId, chatId);
    } else {
        console.log(`[ENGINE] No outgoing edge from ${currentNodeId}. Completing session.`);
        await db.update(automationSessions).set({ status: 'completed' }).where(eq(automationSessions.id, session.id));
        await pusherServer.trigger(`team-${teamId}`, 'chat-status-update', {
            chatId, type: 'automation', status: 'completed'
        });
    }
}

async function processTextOutput(node: Node, instance: InstanceConfig, remoteJid: string, teamId: number, chatId: number, variables: Record<string, any>) {
    if (node.type === 'message') {
        let text = node.data.label as string;
        text = replaceVariables(text, variables);

        if ((instance.connectionType === 'embedded' || (instance.metaToken && instance.metaPhoneNumberId)) && instance.metaToken && instance.metaPhoneNumberId) {
            await sendMetaMessage(instance, remoteJid, { type: 'text', text: { body: text } }, teamId, chatId);
        } else {
            await sendEvolutionMessage(instance, remoteJid, "sendText", { text }, teamId, chatId);
        }
    }
    else if (node.type === 'options') {
        let title = node.data.label as string;
        title = replaceVariables(title, variables);
        const options = (node.data.options as string[]) || [];

        let message = `${title}\n\n`;
        options.forEach((opt, idx) => {
            message += `${idx + 1}. ${opt}\n`;
        });

        if ((instance.connectionType === 'embedded' || (instance.metaToken && instance.metaPhoneNumberId)) && instance.metaToken && instance.metaPhoneNumberId) {
            await sendMetaMessage(instance, remoteJid, { type: 'text', text: { body: message } }, teamId, chatId);
        } else {
            await sendEvolutionMessage(instance, remoteJid, "sendText", { text: message }, teamId, chatId);
        }
    }
}

async function processMediaOutput(node: Node, instance: InstanceConfig, remoteJid: string, teamId: number, chatId: number, variables: Record<string, any> = {}) {
    const data = node.data as any;
    if (!data.mediaUrl) return;

    try {
        // Build the media URL that Evolution API can download from:
        // - In production: use BASE_URL (the public domain)
        // - Locally: use localhost:3000 (Evolution API is on the same machine and can reach it directly)
        let absoluteMediaUrl = '';
        if (data.mediaUrl.startsWith('http://') || data.mediaUrl.startsWith('https://')) {
            absoluteMediaUrl = data.mediaUrl;
        } else {
            const baseUrl = process.env.BASE_URL
                ? process.env.BASE_URL.replace(/\/+$/, '')
                : 'http://localhost:3000';
            absoluteMediaUrl = `${baseUrl}${data.mediaUrl}`;
        }

        const caption = replaceVariables(data.caption || '', variables);
        const mediaType = data.mediaType || 'image';

        // Infer mimetype from file extension if not explicitly stored
        let mimetype = data.mediaMimetype;
        if (!mimetype) {
            const ext = (data.mediaUrl as string).split('.').pop()?.toLowerCase();
            const mimeMap: Record<string, string> = {
                'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'png': 'image/png',
                'webp': 'image/webp', 'gif': 'image/gif',
                'mp4': 'video/mp4', 'mov': 'video/quicktime', '3gp': 'video/3gpp',
                'mp3': 'audio/mpeg', 'ogg': 'audio/ogg', 'aac': 'audio/aac',
                'pdf': 'application/pdf', 'doc': 'application/msword',
                'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            };
            mimetype = (ext && mimeMap[ext]) ? mimeMap[ext] : `${mediaType}/jpeg`;
        }

        const payload = {
            media: absoluteMediaUrl,
            mediatype: mediaType,
            mimetype: mimetype,
            caption: caption,
            fileName: data.fileName || "file"
        };

        if ((instance.connectionType === 'embedded' || (instance.metaToken && instance.metaPhoneNumberId)) && instance.metaToken && instance.metaPhoneNumberId) {
            let metaPayload: any = {
                type: mediaType
            };
            metaPayload[mediaType] = { link: absoluteMediaUrl };

            if (caption && mediaType !== 'audio') {
                metaPayload[mediaType].caption = caption;
            }
            if (mediaType === 'document' && data.fileName) {
                metaPayload[mediaType].filename = data.fileName;
            }

            await sendMetaMessage(instance, remoteJid, metaPayload, teamId, chatId, data.mediaUrl);
        } else {
            await sendEvolutionMessage(instance, remoteJid, "sendMedia", payload, teamId, chatId, data.mediaUrl);
        }

    } catch (e) {
        console.error("[ENGINE] processMediaOutput error:", e);
    }
}

async function processMetaInteractiveOutput(node: Node, instance: InstanceConfig, remoteJid: string, teamId: number, chatId: number, variables: Record<string, any>) {
    console.log(`[ENGINE] processMetaInteractiveOutput: nodeId=${node.id}, type=${node.type}, connectionType=${instance.connectionType}`);
    // If we have metaToken, we'll send via Graph API natively. Otherwise, we fallback to Evolution API.

    const data = node.data as any;
    const bodyText = replaceVariables(data.bodyText || '', variables);
    const footerText = replaceVariables(data.footerText || '', variables);
    const titleText = replaceVariables(data.title || '', variables);

    let interactiveObject: any = {
        body: { text: bodyText }
    };

    if (footerText) interactiveObject.footer = { text: footerText };
    if (titleText && node.type === 'list_message') interactiveObject.header = { type: "text", text: titleText };

    if (node.type === 'button_message') {
        const buttons = (data.buttons as any[]) || [];
        interactiveObject.type = "button";
        interactiveObject.action = {
            buttons: buttons.slice(0, 3).map((b, idx) => ({
                type: "reply",
                reply: {
                    id: b.id || b.value || idx.toString(),
                    title: b.text?.substring(0, 20) || "Button"
                }
            }))
        };
    }
    else if (node.type === 'list_message') {
        const buttonText = data.buttonText || "Options";
        const items = (data.items as any[]) || [];

        interactiveObject.type = "list";
        interactiveObject.action = {
            button: buttonText.substring(0, 20),
            sections: [
                {
                    title: "Menu",
                    rows: items.slice(0, 10).map((item, idx) => ({
                        id: item.rowId || item.id || idx.toString(),
                        title: item.title?.substring(0, 24) || "Item",
                        description: item.description?.substring(0, 72) || ""
                    }))
                }
            ]
        };
    }

    const payload = {
        type: "interactive",
        interactive: interactiveObject
    };

    if ((instance.connectionType === 'embedded' || (instance.metaToken && instance.metaPhoneNumberId)) && instance.metaToken && instance.metaPhoneNumberId) {
        console.log(`[ENGINE] processMetaInteractiveOutput sending via Meta. payload=`, JSON.stringify(payload));
        await sendMetaMessage(instance, remoteJid, payload, teamId, chatId);
    } else {
        // Fallback: send via Evolution API using its sendInteractive endpoint format
        await sendEvolutionMessage(instance, remoteJid, "sendInteractive", interactiveObject, teamId, chatId);
    }
}

async function sendEvolutionMessage(
    instance: InstanceConfig,
    remoteJid: string,
    endpoint: "sendText" | "sendMedia" | "sendInteractive",
    contentPayload: any,
    teamId: number,
    chatId: number,
    localMediaUrl?: string
) {
    try {
        // If WA tokens are configured for this team, block automation sends when balance is 0.
        const canSend = await hasAutomationTokens(teamId);
        if (!canSend) {
            return;
        }

        const number = remoteJid.replace('@s.whatsapp.net', '').replace(/\D/g, '');

        if (instance.connectionType === 'embedded' || (instance.metaToken && instance.metaPhoneNumberId)) {
            let metaPayload: any = {
                type: 'text',
                text: { body: '' }
            };

            if (endpoint === 'sendText') {
                metaPayload.text.body = contentPayload.text;
                metaPayload.text.preview_url = true;
            } else if (endpoint === 'sendMedia') {
                const mediaTypeMap: Record<string, string> = {
                    'image': 'image',
                    'video': 'video',
                    'audio': 'audio',
                    'document': 'document'
                };
                const mappedType = mediaTypeMap[contentPayload.mediatype] || 'image';
                metaPayload.type = mappedType;
                delete metaPayload.text;

                metaPayload[mappedType] = {
                    link: contentPayload.media,
                };
                if (contentPayload.caption && mappedType !== 'audio') {
                    metaPayload[mappedType].caption = contentPayload.caption;
                }
                if (contentPayload.fileName && mappedType === 'document') {
                    metaPayload[mappedType].filename = contentPayload.fileName;
                }
            } else if (endpoint === 'sendInteractive') {
                return; // Handled separately directly in processMetaInteractiveOutput
            }

            await sendMetaMessage(instance, remoteJid, metaPayload, teamId, chatId, localMediaUrl);
            return;
        }

        // Only include text-specific fields for sendText — other endpoints crash on unknown fields
        const basePayload: any = {
            number: number,
            delay: 1000,
        };

        if (endpoint === 'sendText') {
            basePayload.linkPreview = true;
            basePayload.mentionsEveryOne = false;
        }

        const payload = {
            ...basePayload,
            ...(endpoint === 'sendInteractive' ? { interactive: contentPayload } : contentPayload)
        };

        console.log(`[ENGINE] sendEvolutionMessage ${endpoint} payload:`, JSON.stringify(payload));

        const encodedInstanceName = encodeURIComponent(instance.instanceName);
        const response = await fetch(
            `${EVOLUTION_API_URL}/message/${endpoint}/${encodedInstanceName}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': instance.accessToken
                },
                body: JSON.stringify(payload)
            }
        );

        const data = await response.json();
        console.log(`[ENGINE] sendEvolutionMessage ${endpoint} response: status=${response.status}`, JSON.stringify(data).substring(0, 300));

        if (!response.ok && endpoint === 'sendInteractive') {
            console.warn(`[ENGINE] sendInteractive failed, falling back to sendText.`);
            let fallbackText = contentPayload.body?.text || "";
            if (contentPayload.type === 'button') {
                fallbackText += "\n\nOptions:\n";
                contentPayload.action?.buttons?.forEach((btn: any, idx: number) => {
                    fallbackText += `${idx + 1}. ${btn.reply?.title || "Option"}\n`;
                });
            } else if (contentPayload.type === 'list') {
                fallbackText += `\n\n${contentPayload.action?.button || "Options"}:\n`;
                contentPayload.action?.sections?.[0]?.rows?.forEach((row: any, idx: number) => {
                    fallbackText += `${idx + 1}. ${row.title}\n`;
                });
            }
            fallbackText += "\n\nType the option name or number.";

            return await sendEvolutionMessage(instance, remoteJid, "sendText", { text: fallbackText }, teamId, chatId, localMediaUrl);
        }

        if (response.ok && data?.key?.id) {
            const messageId = data.key.id;
            const timestamp = new Date();

            let previewText = "Interactive Message";
            let interactiveMetadata = null;
            let messageType = 'conversation'; // Initialize messageType here
            let actualMessageText: string | null = null;

            if (endpoint === 'sendText') {
                previewText = contentPayload.text;
                actualMessageText = previewText;
                messageType = 'extendedTextMessage';
            } else if (endpoint === 'sendMedia') {
                previewText = contentPayload.caption || "Media";
                actualMessageText = contentPayload.caption || null;
                messageType = `${contentPayload.mediatype}Message`;
            } else if (endpoint === 'sendInteractive') {
                interactiveMetadata = JSON.stringify(contentPayload);
                if (contentPayload.type === 'list') {
                    previewText = "List Options";
                    messageType = 'listMessage';
                    actualMessageText = previewText;
                } else if (contentPayload.type === 'button') {
                    previewText = contentPayload.body?.text || "Options";
                    messageType = 'buttonsMessage';
                    actualMessageText = previewText;
                }
            }

            let mediaDetails = {};
            if (localMediaUrl) {
                mediaDetails = {
                    mediaUrl: localMediaUrl,
                    mediaMimetype: contentPayload.mimetype,
                    mediaCaption: contentPayload.caption
                };
            }

            const newMessage = {
                id: messageId,
                chatId: chatId,
                fromMe: true,
                messageType: messageType,
                text: actualMessageText,
                timestamp,
                status: 'sent' as const,
                isInternal: false,
                isAutomation: true,
                quotedMessageText: interactiveMetadata,
                ...mediaDetails
            };

            await db.insert(messages).values(newMessage).onConflictDoNothing();

            await db.update(chats).set({
                lastMessageText: previewText,
                lastMessageTimestamp: timestamp,
                lastMessageFromMe: true,
                lastMessageStatus: 'sent'
            }).where(eq(chats.id, chatId));

            const pusherChannel = `team-${teamId}`;

            await pusherServer.trigger(pusherChannel, 'new-message', {
                ...newMessage,
                timestamp: timestamp.toISOString(),
                remoteJid,
                instance: instance.instanceName,
            });

            await pusherServer.trigger(pusherChannel, 'chat-list-update', {
                id: chatId,
                lastMessageText: previewText,
                lastMessageTimestamp: timestamp.toISOString(),
                lastMessageFromMe: true,
                lastMessageStatus: 'sent',
                remoteJid
            });

            // Best-effort token deduction for automation flows.
            // Only applies if a ledger exists and has a positive balance.
            await deductAutomationToken(teamId, endpoint === 'sendText' ? 'automation_text' :
                (endpoint === 'sendMedia' ? 'automation_media' : 'automation_interactive'), remoteJid);
        }
    } catch (e) {
        console.error(e);
    }
}

async function sendMetaMessage(instance: InstanceConfig, remoteJid: string, messagePayload: any, teamId: number, chatId: number, localMediaUrl?: string) {
    console.log(`[ENGINE] sendMetaMessage: to=${remoteJid}, type=${messagePayload.type}`);
    if (!instance.metaToken || !instance.metaPhoneNumberId) {
        console.warn(`[ENGINE] sendMetaMessage FAIL: missing metaToken or metaPhoneNumberId`);
        return;
    }

    try {
        const canSend = await hasAutomationTokens(teamId);
        if (!canSend) return;

        const cleanPhone = remoteJid.replace('@s.whatsapp.net', '').replace(/\D/g, '');
        const payload = {
            messaging_product: "whatsapp",
            to: cleanPhone,
            ...messagePayload
        };

        const response = await fetch(`${GRAPH_API_URL}/${GRAPH_API_VERSION}/${instance.metaPhoneNumberId}/messages`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${instance.metaToken}`
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json();
        console.log(`[ENGINE] sendMetaMessage response: status=${response.status}`, JSON.stringify(data));

        if (response.ok && data?.messages?.[0]?.id) {
            const messageId = data.messages[0].id;
            const timestamp = new Date();

            let previewText = "Message";
            let interactiveMetadata = null;
            let mediaDetails: any = {};
            let messageTypeStr = 'conversation';
            let actualMessageText: string | null = null;

            if (messagePayload.type === 'interactive') {
                const interactive = messagePayload.interactive;
                previewText = interactive.body.text;
                actualMessageText = previewText;
                interactiveMetadata = JSON.stringify(interactive);
                messageTypeStr = 'interactiveMessage';
            } else if (messagePayload.type === 'text') {
                previewText = messagePayload.text.body;
                actualMessageText = previewText;
                messageTypeStr = 'extendedTextMessage';
            } else if (['image', 'video', 'audio', 'document'].includes(messagePayload.type)) {
                previewText = messagePayload[messagePayload.type].caption || "Media";
                actualMessageText = messagePayload[messagePayload.type].caption || null;
                messageTypeStr = `${messagePayload.type}Message`;
                if (localMediaUrl) {
                    mediaDetails = {
                        mediaUrl: localMediaUrl,
                        mediaCaption: messagePayload[messagePayload.type].caption || null
                    };
                }
            }

            const newMessage = {
                id: messageId,
                chatId: chatId,
                fromMe: true,
                messageType: messageTypeStr,
                text: actualMessageText,
                timestamp,
                status: 'sent' as const,
                isInternal: false,
                isAutomation: true,
                quotedMessageText: interactiveMetadata,
                ...mediaDetails
            };

            await db.insert(messages).values(newMessage).onConflictDoNothing();

            await db.update(chats).set({
                lastMessageText: previewText,
                lastMessageTimestamp: timestamp,
                lastMessageFromMe: true,
                lastMessageStatus: 'sent'
            }).where(eq(chats.id, chatId));

            const pusherChannel = `team-${teamId}`;

            await pusherServer.trigger(pusherChannel, 'new-message', {
                ...newMessage,
                timestamp: timestamp.toISOString(),
                remoteJid,
                instance: instance.instanceName,
            });

            await pusherServer.trigger(pusherChannel, 'chat-list-update', {
                id: chatId,
                lastMessageText: previewText,
                lastMessageTimestamp: timestamp.toISOString(),
                lastMessageFromMe: true,
                lastMessageStatus: 'sent',
                remoteJid
            });

            // Best-effort token deduction for automation interactive messages.
            await deductAutomationToken(teamId, messagePayload.type === 'interactive' ? 'automation_interactive' : (messagePayload.type === 'text' ? 'automation_text' : 'automation_media'), remoteJid);
        }
    } catch (e) {
        console.error(e);
    }
}

async function processSaveContact(node: Node, session: any, teamId: number, chatId: number) {
    const data = node.data as any;
    const variables = (session.variables as Record<string, string>) || {};

    let contactName = 'New Contact';
    if (data.nameVariable && variables[data.nameVariable]) {
        contactName = variables[data.nameVariable];
    } else {
        const chat = await db.query.chats.findFirst({ where: eq(chats.id, chatId), columns: { name: true, pushName: true } });
        contactName = chat?.name || chat?.pushName || contactName;
    }

    await db.transaction(async (tx) => {
        const [contact] = await tx.insert(contacts)
            .values({
                teamId,
                chatId,
                name: contactName,
                assignedUserId: data.agentId && data.agentId !== 'null' ? parseInt(data.agentId) : null,
                funnelStageId: data.funnelStageId && data.funnelStageId !== 'null' ? parseInt(data.funnelStageId) : null,
                updatedAt: new Date()
            })
            .onConflictDoUpdate({
                target: [contacts.chatId],
                set: {
                    name: contactName,
                    assignedUserId: data.agentId && data.agentId !== 'null' ? parseInt(data.agentId) : undefined,
                    funnelStageId: data.funnelStageId && data.funnelStageId !== 'null' ? parseInt(data.funnelStageId) : undefined,
                    updatedAt: new Date()
                }
            })
            .returning();

        if (data.tagId && data.tagId !== 'null' && contact) {
            await tx.insert(contactTags).values({
                contactId: contact.id,
                tagId: parseInt(data.tagId)
            }).onConflictDoNothing();
        }
    });
}