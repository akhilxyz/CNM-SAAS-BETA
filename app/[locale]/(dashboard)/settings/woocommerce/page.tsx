'use client';

import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, CheckCircle2, ExternalLink, ShoppingCart, ShoppingBag, MessageSquare, Zap } from 'lucide-react';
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

export default function WooCommerceSettingsPage() {
    const { data: instances } = useSWR<any[]>('/api/instance/details', fetcher, { revalidateOnFocus: false });
    const { data: wooData, mutate: mutateWooData, isLoading } = useSWR<any>('/api/woocommerce/settings', fetcher, { revalidateOnFocus: false });

    const allInstances = instances || [];
    const [isHydrated, setIsHydrated] = useState(false);
    const [status, setStatus] = useState<'disconnected' | 'connected'>('disconnected');

    // Settings fields
    const [storeUrl, setStoreUrl] = useState('');
    const [consumerKey, setConsumerKey] = useState('');
    const [consumerSecret, setConsumerSecret] = useState('');
    const [instanceId, setInstanceId] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (wooData && !isHydrated) {
            if (wooData.settings) {
                setStoreUrl(wooData.settings.storeUrl || '');
                setConsumerKey(wooData.settings.consumerKey || '');
                setConsumerSecret(wooData.settings.consumerSecret || '');
                setInstanceId(wooData.settings.instanceId ? wooData.settings.instanceId.toString() : '');
                setStatus('connected');
            }
            setIsHydrated(true);
        }
    }, [wooData, isHydrated]);

    const handleSave = async () => {
        if (!storeUrl || !consumerKey || !consumerSecret || !instanceId) {
            toast.error("Please fill all required connection fields.");
            return;
        }
        setIsSaving(true);
        try {
            const res = await fetch('/api/woocommerce/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ storeUrl, consumerKey, consumerSecret, instanceId })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to save settings');
            setStatus('connected');
            toast.success('WooCommerce connected successfully!');
            mutateWooData();
        } catch (error: any) {
            toast.error(error.message || 'Failed to save configuration');
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading && !isHydrated) {
        return <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
    }

    return (
        <section className="flex-1 p-4 lg:p-8 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-lg lg:text-2xl font-medium text-foreground">WooCommerce</h1>
                    <p className="text-muted-foreground text-sm mt-1">Connect your WooCommerce store to send automated WhatsApp messages.</p>
                </div>
                <Badge variant={status === 'connected' ? 'default' : 'secondary'} className={status === 'connected' ? 'bg-green-500 hover:bg-green-600' : ''}>
                    {status === 'connected' ? <><CheckCircle2 className="mr-1 h-3 w-3" /> Connected</> : 'Not Connected'}
                </Badge>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Store Connection</CardTitle>
                    <CardDescription>Enter your WooCommerce REST API credentials to link your store.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Store URL</Label>
                            <Input placeholder="https://yourstore.com" value={storeUrl} onChange={e => setStoreUrl(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>Consumer Key</Label>
                            <Input placeholder="ck_xxxxxxxxxxxxxxxxxxxx" value={consumerKey} onChange={e => setConsumerKey(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>Consumer Secret</Label>
                            <Input type="password" placeholder="cs_xxxxxxxxxxxxxxxxxxxx" value={consumerSecret} onChange={e => setConsumerSecret(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>WhatsApp Instance</Label>
                            <Select value={instanceId} onValueChange={setInstanceId}>
                                <SelectTrigger><SelectValue placeholder="Select an instance" /></SelectTrigger>
                                <SelectContent>
                                    {allInstances.map((i: any) => (
                                        <SelectItem key={i.dbId} value={i.dbId.toString()}>{i.instanceName}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <Button onClick={handleSave} disabled={isSaving} className="mt-2">
                        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {status === 'connected' ? 'Update Connection' : '🔗 Connect WooCommerce'}
                    </Button>
                </CardContent>
            </Card>

            {/* How to guide */}
            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">1. Generate API Keys</CardTitle>
                        <ShoppingBag className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <p className="text-xs text-muted-foreground">Go to WooCommerce → Settings → Advanced → REST API to add keys with Read/Write permission.</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">2. Add Webhooks in WP</CardTitle>
                        <Zap className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <p className="text-xs text-muted-foreground">In WooCommerce → Settings → Advanced → Webhooks, add a webhook pointing to your delivery URL.</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">3. Configure Automations</CardTitle>
                        <MessageSquare className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <p className="text-xs text-muted-foreground">Once connected, go to the <Link href="/woocommerce" className="text-primary underline underline-offset-2">WooCommerce page</Link> to configure message templates for each event.</p>
                    </CardContent>
                </Card>
            </div>

            {status === 'connected' && (
                <div className="flex items-center gap-3 p-4 bg-primary/5 border border-primary/20 rounded-lg">
                    <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                    <div className="flex-1">
                        <p className="text-sm font-medium">Store is connected!</p>
                        <p className="text-xs text-muted-foreground">Configure automations and view message logs on the WooCommerce page.</p>
                    </div>
                    <Button asChild variant="outline" size="sm">
                        <Link href="/woocommerce"><ExternalLink className="h-4 w-4 mr-2" />Open WooCommerce</Link>
                    </Button>
                </div>
            )}
        </section>
    );
}
