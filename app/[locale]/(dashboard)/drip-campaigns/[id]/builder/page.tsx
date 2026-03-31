'use client';

import React, { useCallback, useEffect, useState } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import {
    ReactFlow,
    MiniMap,
    Controls,
    Background,
    useNodesState,
    useEdgesState,
    addEdge,
    Connection,
    Edge,
    Panel,
    ReactFlowProvider
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Loader2, ArrowLeft, Save, MessageSquare, Clock, ArrowLeftRight, Tag, Zap, Play, Square, StopCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { TriggerNode, MessageNode, DelayNode, ConditionNode, ActionNode, EndFlowNode } from '@/components/flow-builder/CustomNodes';
import { PropertiesPanel } from '@/components/flow-builder/PropertiesPanel';
import { useOnSelectionChange } from '@xyflow/react';

const nodeTypes = {
    trigger: TriggerNode,
    message: MessageNode,
    delay: DelayNode,
    condition: ConditionNode,
    action: ActionNode,
    end: EndFlowNode,
};

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch');
    return res.json();
};

let idCounter = 0;
const getId = () => `node_xyz_${idCounter++}_${Date.now()}`;

function FlowCanvas({ campaignId, initialData, campaignName, campaignStatus, triggerConfig }: {
    campaignId: string;
    initialData?: any;
    campaignName: string;
    campaignStatus: string;
    triggerConfig?: any;
}) {
    const router = useRouter();

    // Build the initial trigger node data from triggerConfig (set on create page)
    const defaultTriggerNodeData = triggerConfig ? {
        label: 'Start Trigger',
        triggerType: triggerConfig.type,
        ...(triggerConfig.tagId ? { triggerTagId: String(triggerConfig.tagId) } : {}),
        ...(triggerConfig.razorpayEvent ? { razorpayEvent: triggerConfig.razorpayEvent } : {}),
        ...(triggerConfig.scheduledAt ? { scheduledAt: triggerConfig.scheduledAt } : {}),
    } : { label: 'Start Trigger' };

    const defaultNodes = initialData?.nodes?.length
        ? initialData.nodes
        : [{ id: 'trigger_1', type: 'trigger', position: { x: 250, y: 50 }, data: defaultTriggerNodeData }];

    const [nodes, setNodes, onNodesChange] = useNodesState(defaultNodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState(initialData?.edges || []);
    const [isSaving, setIsSaving] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);
    const [currentStatus, setCurrentStatus] = useState(campaignStatus);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

    useOnSelectionChange({
        onChange: ({ nodes }) => {
            setSelectedNodeId(nodes.length === 1 ? nodes[0].id : null);
        },
    });

    const selectedNode = nodes.find(n => n.id === selectedNodeId) || null;

    const updateNodeData = (nodeId: string, newData: any) => {
        setNodes((nds) =>
            nds.map((node) => {
                if (node.id === nodeId) {
                    return { ...node, data: { ...node.data, ...newData } };
                }
                return node;
            })
        );
    };

    const onConnect = useCallback((params: Connection | Edge) => setEdges((eds) => addEdge(params, eds)), [setEdges]);

    const onAddNode = (type: string, label: string) => {
        const newNode = {
            id: getId(),
            type: type,
            position: { x: 250, y: nodes.length * 100 + 100 },
            data: { label: `${label}` },
        };
        setNodes((nds) => nds.concat(newNode));
    };

    const saveFlow = async () => {
        setIsSaving(true);
        try {
            const res = await fetch(`/api/drip-campaigns/${campaignId}/flow`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ flowData: { nodes, edges } })
            });
            if (!res.ok) throw new Error('Failed to save flow');
            toast.success('Campaign flow saved successfully');
        } catch (error) {
            toast.error('Error saving flow');
        } finally {
            setIsSaving(false);
        }
    };

    const publishCampaign = async () => {
        setIsPublishing(true);
        try {
            // Save first
            await fetch(`/api/drip-campaigns/${campaignId}/flow`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ flowData: { nodes, edges } }),
            });
            const res = await fetch(`/api/drip-campaigns/${campaignId}/publish`, { method: 'POST' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to publish');
            setCurrentStatus('active');
            toast.success('Campaign published and is now active!');
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setIsPublishing(false);
        }
    };

    const togglePause = async () => {
        try {
            const res = await fetch(`/api/drip-campaigns/${campaignId}/pause`, { method: 'POST' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            setCurrentStatus(data.status);
            toast.success(data.status === 'paused' ? 'Campaign paused' : 'Campaign resumed');
        } catch (err: any) {
            toast.error(err.message);
        }
    };

    return (
        <div className="flex flex-col h-screen w-full">
            <header className="flex justify-between items-center px-6 py-4 bg-background border-b z-10 shrink-0">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => router.push('/drip-campaigns')} className="hover:bg-muted shrink-0">
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-xl font-bold text-foreground">{campaignName || 'Builder'}</h1>
                            <Badge variant={currentStatus === 'active' ? 'default' : currentStatus === 'paused' ? 'secondary' : 'outline'}
                                className="text-[10px] uppercase tracking-wider">
                                {currentStatus}
                            </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">Automation Flow Builder</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" onClick={saveFlow} disabled={isSaving}>
                        {isSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                        Save Draft
                    </Button>
                    {currentStatus === 'active' || currentStatus === 'paused' ? (
                        <Button variant={currentStatus === 'active' ? 'secondary' : 'default'} onClick={togglePause}>
                            {currentStatus === 'active' ? <><Square className="h-4 w-4 mr-2" />Pause</> : <><Play className="h-4 w-4 mr-2" />Resume</>}
                        </Button>
                    ) : (
                        <Button onClick={publishCampaign} disabled={isPublishing} className="bg-green-600 hover:bg-green-700 text-white">
                            {isPublishing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}
                            Publish
                        </Button>
                    )}
                </div>
            </header>
            <main className="flex-1 w-full bg-muted/10 relative">
                <ReactFlow
                    nodeTypes={nodeTypes}
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    fitView
                    deleteKeyCode={['Backspace', 'Delete']}
                >
                    <Controls />
                    <MiniMap />
                    <Background gap={16} size={1} />
                    <Panel position="top-left" className="bg-background/95 backdrop-blur-md p-4 rounded-xl border shadow-lg w-64 flex flex-col gap-2">
                        <h3 className="font-semibold text-sm mb-2 text-muted-foreground uppercase tracking-wider">Add Node</h3>

                        <Button variant="outline" className="justify-start shadow-none" onClick={() => onAddNode('message', 'Send Message')}>
                            <MessageSquare className="w-4 h-4 mr-2 text-blue-500" /> Send Message
                        </Button>
                        <Button variant="outline" className="justify-start shadow-none" onClick={() => onAddNode('delay', 'Time Delay')}>
                            <Clock className="w-4 h-4 mr-2 text-amber-500" /> Time Delay
                        </Button>
                        <Button variant="outline" className="justify-start shadow-none" onClick={() => onAddNode('condition', 'If / Else Condition')}>
                            <ArrowLeftRight className="w-4 h-4 mr-2 text-purple-500" /> Condition Branch
                        </Button>
                        <Button variant="outline" className="justify-start shadow-none" onClick={() => onAddNode('action', 'Tag Action')}>
                            <Tag className="w-4 h-4 mr-2 text-emerald-500" /> Tag Contact
                        </Button>

                        <Button variant="outline" className="justify-start shadow-none" onClick={() => onAddNode('end', 'End Flow')}>
                            <StopCircle className="w-4 h-4 mr-2 text-slate-500" /> End Flow
                        </Button>

                        <TooltipProvider delayDuration={100}>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <div className="w-full">
                                        <Button
                                            variant="outline"
                                            className="justify-start shadow-none w-full opacity-50 cursor-not-allowed"
                                            disabled
                                        >
                                            <Zap className="w-4 h-4 mr-2 text-rose-400" /> External Webhook
                                        </Button>
                                    </div>
                                </TooltipTrigger>
                                <TooltipContent side="right">
                                    🚀 Coming Soon
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    </Panel>

                    <PropertiesPanel
                        selectedNode={selectedNode}
                        updateNodeData={updateNodeData}
                        closePanel={() => setSelectedNodeId(null)}
                    />
                </ReactFlow>
            </main>
        </div>
    );
}

export default function BuilderPage({ params }: { params: Promise<{ id: string }> }) {
    const [id, setId] = useState<string>('');
    useEffect(() => { params.then(p => setId(p.id)) }, [params]);

    const { data: campaignData, isLoading } = useSWR(id ? `/api/drip-campaigns/${id}/flow` : null, fetcher);

    if (isLoading || !id) {
        return <div className="flex h-screen w-full items-center justify-center"><Loader2 className="animate-spin text-muted-foreground w-8 h-8" /></div>;
    }

    if (!campaignData?.campaign) {
        return <div className="flex h-screen w-full items-center justify-center text-muted-foreground">Campaign not found</div>;
    }

    return (
        <ReactFlowProvider>
            <FlowCanvas
                campaignId={id}
                initialData={campaignData.campaign.flowData}
                campaignName={campaignData.campaign.name}
                campaignStatus={campaignData.campaign.status ?? 'draft'}
                triggerConfig={campaignData.campaign.triggerConfig ?? null}
            />
        </ReactFlowProvider>
    );
}
