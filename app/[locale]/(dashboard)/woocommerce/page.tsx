'use client';

import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Loader2, CheckCircle2, MessageSquare, Zap, AlertCircle, ExternalLink, ShoppingCart } from 'lucide-react';
import useSWR from 'swr';
import Link from 'next/link';

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) {
        let err = new Error('An error occurred while fetching the data.');
        try { const data = await res.json(); if (data.error) err.message = data.error; } catch (e) { }
        throw err;
    }
    return res.json();
};

const AUTOMATION_EVENTS = [
    { id: 'order.created', label: 'New Order Placed', description: 'Triggered when a new order is placed.' },
    { id: 'order.created.cod', label: 'Cash on Delivery (COD)', description: 'Triggered when a COD order is placed.' },
    { id: 'order.updated.processing', label: 'Order Processing', description: 'Triggered when order status changes to Processing.' },
    { id: 'order.updated.completed', label: 'Order Completed', description: 'Triggered when order status changes to Completed.' },
    { id: 'order.updated.failed', label: 'Order Failed', description: 'Triggered when order status changes to Failed.' },
    { id: 'order.updated.refunded', label: 'Order Refunded', description: 'Triggered when order status changes to Refunded.' },
    { id: 'checkout.abandoned', label: 'Abandoned Cart', description: 'Triggered when a cart is abandoned (requires compatible WP plugin).' },
];

export default function WooCommerceModule() {
    const { data: templates } = useSWR<any[]>('/api/templates/list', fetcher, { revalidateOnFocus: false });
    const { data: wooData, mutate: mutateWooData, isLoading: isWooLoading } = useSWR<any>('/api/woocommerce/settings', fetcher, { revalidateOnFocus: false });
    const { data: logsData } = useSWR<any>('/api/woocommerce/logs', fetcher, { refreshInterval: 30000, revalidateOnFocus: false });

    const approvedTemplates = templates?.filter((t: any) => t.status === 'APPROVED') || [];

    const [isConnected, setIsConnected] = useState(false);
    const [activeTab, setActiveTab] = useState('automations');
    const [isHydrated, setIsHydrated] = useState(false);

    const [automationsState, setAutomationsState] = useState<Record<string, { isActive: boolean, templateId: string }>>({});
    const [isSavingAutomations, setIsSavingAutomations] = useState(false);

    useEffect(() => {
        if (wooData && !isHydrated) {
            if (wooData.settings) {
                setIsConnected(true);
            }
            if (wooData.automations) {
                const stateObj: Record<string, { isActive: boolean, templateId: string }> = {};
                wooData.automations.forEach((auto: any) => {
                    stateObj[auto.eventType] = {
                        isActive: auto.isActive,
                        templateId: auto.templateId ? auto.templateId.toString() : ''
                    };
                });
                setAutomationsState(stateObj);
            }
            setIsHydrated(true);
        }
    }, [wooData, isHydrated]);

    const handleSaveAutomations = async () => {
        setIsSavingAutomations(true);
        try {
            const payload = Object.entries(automationsState).map(([eventType, config]) => ({
                eventType,
                templateId: config.templateId,
                isActive: config.isActive
            }));

            const res = await fetch('/api/woocommerce/automations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ automations: payload })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to save automations');
            toast.success('Automations updated successfully!');
            mutateWooData();
        } catch (error: any) {
            toast.error(error.message || 'Failed to save automations');
        } finally {
            setIsSavingAutomations(false);
        }
    };

    const updateAutomation = (eventId: string, key: 'isActive' | 'templateId', value: any) => {
        setAutomationsState(prev => ({
            ...prev,
            [eventId]: { ...prev[eventId], [key]: value }
        }));
    };

    // Show spinner only on very first load
    if (isWooLoading && !isHydrated) {
        return <div className="flex h-full items-center justify-center pt-[20vh]"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
    }

    // Not connected — show redirect card
    if (!isConnected) {
        return (
            <div className="flex-1 p-8 pt-6">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-3xl font-bold tracking-tight">WooCommerce</h2>
                        <p className="text-muted-foreground">Automated WhatsApp messages for your WooCommerce store.</p>
                    </div>
                    <Badge variant="secondary">Not Connected</Badge>
                </div>

                <Card className="border-dashed">
                    <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                        <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-5">
                            <ShoppingCart className="h-8 w-8 text-primary" />
                        </div>
                        <h3 className="text-xl font-bold mb-2">Connect Your WooCommerce Store</h3>
                        <p className="text-muted-foreground text-sm max-w-md mb-6">
                            To start sending automated WhatsApp messages for orders, shipping updates, and more — you need to connect your store first.
                        </p>
                        <Button asChild size="lg">
                            <Link href="/settings/woocommerce">
                                <ExternalLink className="mr-2 h-4 w-4" />
                                Go to Settings → WooCommerce
                            </Link>
                        </Button>
                        <p className="text-xs text-muted-foreground mt-4">You'll need your WooCommerce Consumer Key, Consumer Secret, and Store URL.</p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="flex-1 space-y-6 p-8 pt-6 relative h-full">
            <div className="flex items-center justify-between space-y-2">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">WooCommerce</h2>
                    <p className="text-muted-foreground">Manage automated WhatsApp messages and view logs.</p>
                </div>
                <div className="flex items-center gap-3">
                    <Badge className="bg-green-500 hover:bg-green-600">
                        <CheckCircle2 className="mr-1 h-3 w-3" /> Connected
                    </Badge>
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/settings/woocommerce"><ExternalLink className="mr-2 h-3 w-3" />Settings</Link>
                    </Button>
                </div>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
                <TabsList>
                    <TabsTrigger value="automations"><Zap className="mr-2 h-4 w-4" />Automations</TabsTrigger>
                    <TabsTrigger value="logs"><MessageSquare className="mr-2 h-4 w-4" />Message Logs</TabsTrigger>
                </TabsList>

                <TabsContent value="automations" className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                    <Card>
                        <CardHeader>
                            <div className="flex justify-between items-center">
                                <div>
                                    <CardTitle>Map Automations</CardTitle>
                                    <CardDescription>Select which approved Meta template to send for each WooCommerce event.</CardDescription>
                                </div>
                                <Button onClick={handleSaveAutomations} disabled={isSavingAutomations}>
                                    {isSavingAutomations ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                                    Save Automations
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent>
                            {approvedTemplates.length === 0 ? (
                                <div className="flex items-center gap-3 p-4 bg-yellow-500/10 text-yellow-600 dark:text-yellow-500 rounded-lg border border-yellow-500/20">
                                    <AlertCircle className="h-5 w-5" />
                                    <p className="text-sm">You don't have any APPROVED templates. Please create and approve a WhatsApp template first.</p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {AUTOMATION_EVENTS.map((event) => {
                                        const currentState = automationsState[event.id] || { isActive: false, templateId: '' };
                                        return (
                                            <div key={event.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border bg-card gap-4">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-3">
                                                        <Switch
                                                            checked={currentState.isActive}
                                                            onCheckedChange={(checked) => updateAutomation(event.id, 'isActive', checked)}
                                                        />
                                                        <span className="font-semibold text-base">{event.label}</span>
                                                    </div>
                                                    <p className="text-sm text-muted-foreground ml-[52px]">{event.description}</p>
                                                </div>
                                                <div className="w-full sm:w-[350px]">
                                                    <Select
                                                        value={currentState.templateId}
                                                        onValueChange={(val) => updateAutomation(event.id, 'templateId', val)}
                                                    >
                                                        <SelectTrigger disabled={!currentState.isActive}>
                                                            <SelectValue placeholder="Select an approved template..." />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {approvedTemplates.map((tpl: any) => (
                                                                <SelectItem key={tpl.id} value={tpl.id.toString()}>
                                                                    {tpl.name} ({tpl.language})
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="logs" className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                    <Card>
                        <CardHeader>
                            <CardTitle>Sent Messages Log</CardTitle>
                            <CardDescription>History of automated WhatsApp messages sent via WooCommerce triggers.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {!logsData?.logs?.length ? (
                                <div className="flex flex-col items-center justify-center h-48 text-muted-foreground bg-muted/30 rounded-lg border border-dashed">
                                    <MessageSquare className="h-10 w-10 mb-3 opacity-20" />
                                    <p className="text-sm">No messages sent yet.</p>
                                    <p className="text-xs mt-1">Once orders start processing, logs will appear here.</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {logsData.logs.map((log: any) => (
                                        <div key={log.id} className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 border rounded-lg bg-card">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="outline" className="uppercase text-[10px]">{log.eventType}</Badge>
                                                    <span className="font-medium text-sm">Order #{log.orderId || 'N/A'}</span>
                                                </div>
                                                <p className="text-sm text-muted-foreground">Sent to: {log.customerPhone || 'Unknown Number'}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    Template: {log.template?.name || 'Unknown'} • {new Date(log.createdAt).toLocaleString()}
                                                </p>
                                            </div>
                                            <div className="mt-2 sm:mt-0">
                                                <Badge variant={log.status === 'success' ? 'default' : log.status === 'failed' ? 'destructive' : 'secondary'}>
                                                    {log.status}
                                                </Badge>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
