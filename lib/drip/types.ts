/**
 * Shared TypeScript types for the Drip Campaign V3 system.
 * All types mirror the Drizzle schema definitions.
 */

// ─── Flow Graph ────────────────────────────────────────────

export type NodeType =
    | 'trigger'
    | 'message'
    | 'delay'
    | 'condition'
    | 'action'
    | 'webhook'
    | 'end';

export interface FlowNodeData {
    label?: string;
    // Trigger node
    triggerType?: 'tag_added' | 'contact_created' | 'manual' | 'razorpay' | 'webhook';
    triggerTagId?: string;
    // Message node
    messageType?: 'template' | 'custom';
    templateId?: string;
    templateName?: string;
    templateLanguage?: string;
    templateVariableValues?: Record<string, string>;
    customText?: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'video' | 'document';
    // Delay node
    delayValue?: string;
    delayUnit?: 'minutes' | 'hours' | 'days';
    // Condition node
    conditionType?: 'has_tag' | 'has_replied';
    conditionTagId?: string;
    // Action node
    actionType?: 'add_tag' | 'remove_tag' | 'stop_campaign';
    tagId?: string;
}

export interface FlowNode {
    id: string;
    type: NodeType;
    position: { x: number; y: number };
    data: FlowNodeData;
}

export interface FlowEdge {
    id: string;
    source: string;
    target: string;
    sourceHandle?: string; // 'true' | 'false' for condition nodes
    targetHandle?: string;
}

export interface FlowGraph {
    nodes: FlowNode[];
    edges: FlowEdge[];
}

// ─── Campaign Config ───────────────────────────────────────

export interface TriggerConfig {
    type: 'tag_added' | 'contact_created' | 'manual' | 'razorpay' | 'webhook';
    tagId?: number;              // for tag_added
    razorpayEvent?: string;      // e.g. 'payment.captured'
    webhookToken?: string;       // for webhook trigger
}

export interface GoalConfig {
    type: 'tag_added' | 'razorpay_payment' | 'none';
    tagId?: number;
    razorpayEvent?: string;
    action: 'stop' | 'jump';
    jumpNodeId?: string;         // if action = 'jump'
}

// ─── Journey / Subscriber ─────────────────────────────────

export type JourneyStatus = 'running' | 'completed' | 'stopped' | 'goal_achieved' | 'failed';

export interface JourneyState {
    lastSentNodeId?: string;
    templateVariableOverrides?: Record<string, string>;
}

// ─── Node Execution Result ────────────────────────────────

export interface NodeExecutionResult {
    success: boolean;
    nextNodeId?: string;
    conditionResult?: 'true' | 'false';
    error?: string;
    shouldStop?: boolean;
}
