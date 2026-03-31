import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { MessageSquare, Clock, ArrowLeftRight, Tag, Zap, Play } from 'lucide-react';

// Wrapper for consistent node styling
const NodeWrapper = ({ title, icon: Icon, colorClass, children, selected, isTrigger = false }: any) => (
    <div className={`bg-background border-2 rounded-xl shadow-sm w-[280px] overflow-hidden transition-all ${selected ? 'border-primary shadow-md ring-2 ring-primary/20' : 'border-border'}`}>
        {!isTrigger && <Handle type="target" position={Position.Top} className="w-3 h-3 bg-muted-foreground border-2 border-background" />}

        <div className={`px-4 py-3 flex items-center gap-3 border-b ${colorClass}`}>
            <div className="bg-background/90 p-1.5 rounded-md shadow-sm">
                <Icon className="w-4 h-4 text-foreground" />
            </div>
            <div className="font-semibold text-sm text-foreground tracking-wide uppercase">{title}</div>
        </div>

        <div className="p-4 flex flex-col gap-2 relative bg-muted/10">
            {children}
        </div>

        <Handle type="source" position={Position.Bottom} className="w-3 h-3 bg-primary border-2 border-background" />
    </div>
);

const TRIGGER_LABELS: Record<string, string> = {
    tag_added: '🏷️ Tag Added',
    contact_created: '👥 New Contact Created',
    specific_date: '📅 Scheduled Date & Time',
    manual: '👤 Manual Enrollment',
    razorpay: '💳 Razorpay Event',
    webhook: '🔗 External Webhook',
    google_sheets: '📊 Google Sheets',
};

export const TriggerNode = ({ data, selected }: any) => {
    const typeLabel = data.triggerType ? TRIGGER_LABELS[data.triggerType] ?? data.triggerType : null;
    const subLabel = data.razorpayEvent
        ? data.razorpayEvent
        : data.triggerTagId
            ? `Tag ID: ${data.triggerTagId}`
            : data.scheduledAt
                ? new Date(data.scheduledAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
                : null;

    return (
        <NodeWrapper title="Start Trigger" icon={Play} colorClass="bg-indigo-500/10 border-b-indigo-500/20" selected={selected} isTrigger={true}>
            {typeLabel ? (
                <div className="flex flex-col gap-0.5">
                    <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">{typeLabel}</div>
                    {subLabel && <div className="text-[10px] text-muted-foreground">{subLabel}</div>}
                </div>
            ) : (
                <div className="text-xs text-muted-foreground italic">Select a trigger event in Properties →</div>
            )}
        </NodeWrapper>
    );
};


export const MessageNode = ({ data, selected }: any) => {
    return (
        <NodeWrapper title="Send Message" icon={MessageSquare} colorClass="bg-blue-500/10 border-b-blue-500/20" selected={selected}>
            <div className="text-xs font-medium truncate">
                {data.messageType === 'template' ? `Template: ${data.templateName || 'Unselected'}` : 'Custom Text Message'}
            </div>
            {data.mediaUrl && <div className="text-[10px] text-muted-foreground truncate">Media attached</div>}
        </NodeWrapper>
    );
};

export const DelayNode = ({ data, selected }: any) => {
    return (
        <NodeWrapper title="Time Delay" icon={Clock} colorClass="bg-amber-500/10 border-b-amber-500/20" selected={selected}>
            <div className="text-xs font-medium">
                {data.delayValue ? `Waits for ${data.delayValue} ${data.delayUnit}` : 'Configure delay time'}
            </div>
        </NodeWrapper>
    );
};

export const ConditionNode = ({ data, selected }: any) => {
    return (
        <div className={`bg-background border-2 rounded-xl shadow-sm w-[280px] overflow-hidden transition-all ${selected ? 'border-purple-500 shadow-md ring-2 ring-purple-500/20' : 'border-border'}`}>
            <Handle type="target" position={Position.Top} className="w-3 h-3 bg-muted-foreground border-2 border-background" />

            <div className="px-4 py-3 flex items-center gap-3 border-b bg-purple-500/10 border-b-purple-500/20">
                <div className="bg-background/90 p-1.5 rounded-md shadow-sm">
                    <ArrowLeftRight className="w-4 h-4 text-foreground" />
                </div>
                <div className="font-semibold text-sm text-foreground tracking-wide uppercase">Condition</div>
            </div>

            <div className="p-4 flex flex-col gap-2 relative bg-muted/10">
                <div className="text-xs font-medium">
                    {data.conditionType ? `If ${data.conditionType} is met` : 'Configure logic branch'}
                </div>
            </div>

            {/* Condition nodes have TWO source handles (True / False) */}
            <div className="flex justify-between px-8 py-2 bg-muted/30 border-t text-[10px] text-muted-foreground font-bold tracking-wider relative">
                <span>TRUE</span>
                <span>FALSE</span>
                <Handle type="source" position={Position.Bottom} id="true" className="w-3 h-3 bg-green-500 border-2 border-background absolute left-10 -bottom-[7px]" />
                <Handle type="source" position={Position.Bottom} id="false" className="w-3 h-3 bg-red-500 border-2 border-background absolute right-10 -bottom-[7px]" />
            </div>
        </div>
    );
};

export const ActionNode = ({ data, selected }: any) => {
    return (
        <NodeWrapper title="CRM Action" icon={Tag} colorClass="bg-emerald-500/10 border-b-emerald-500/20" selected={selected}>
            <div className="text-xs font-medium">
                {data.actionType === 'add_tag' ? `Add Tag: ${data.tagId || '...'}` : 'Execute CRM action'}
            </div>
        </NodeWrapper>
    );
};

export const EndFlowNode = ({ selected }: any) => {
    return (
        <div className={`bg-background border-2 rounded-xl shadow-sm w-[220px] overflow-hidden transition-all ${selected ? 'border-slate-500 shadow-md ring-2 ring-slate-500/20' : 'border-border'}`}>
            <Handle type="target" position={Position.Top} className="w-3 h-3 bg-muted-foreground border-2 border-background" />
            <div className="px-4 py-4 flex flex-col items-center gap-2 bg-slate-500/10">
                <div className="bg-background/90 p-2 rounded-full shadow-sm">
                    <div className="w-4 h-4 rounded-full bg-slate-500" />
                </div>
                <div className="font-semibold text-sm text-foreground tracking-wide uppercase">End Flow</div>
                <div className="text-[10px] text-muted-foreground">Journey terminates here</div>
            </div>
        </div>
    );
};

