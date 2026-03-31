'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import { Plus, MoreVertical, Loader2, GitBranch, Play, Pause, Trash2, Edit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch');
    return res.json();
};

export default function DripCampaignsPage() {
    const router = useRouter();
    const { data: dripsData, isLoading, mutate } = useSWR('/api/drip-campaigns/list', fetcher);

    // Feature Check
    const { data: featureData, isLoading: isFeatureLoading } = useSWR('/api/features?name=isDripCampaignsEnabled', fetcher);

    const toggleStatus = async (id: number, currentStatus: string) => {
        const newStatus = currentStatus === 'active' ? 'paused' : 'active';
        try {
            const res = await fetch(`/api/drip-campaigns/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus })
            });
            if (res.ok) {
                toast.success(`Campaign ${newStatus}`);
                mutate();
            } else {
                toast.error('Failed to update campaign');
            }
        } catch (err) {
            toast.error('Error updating status');
        }
    };

    const deleteCampaign = async (id: number) => {
        if (!confirm('Are you sure you want to delete this drip campaign? All sequence steps, audiences, and subscribers will be completely erased.')) return;
        try {
            const res = await fetch(`/api/drip-campaigns/${id}`, {
                method: 'DELETE'
            });
            if (res.ok) {
                toast.success('Campaign deleted');
                mutate();
            } else {
                toast.error('Failed to delete campaign');
            }
        } catch (err) {
            toast.error('Error deleting campaign');
        }
    };

    if (isFeatureLoading || isLoading) {
        return <div className="flex h-full items-center justify-center"><Loader2 className="animate-spin text-muted-foreground w-8 h-8" /></div>;
    }

    if (featureData && !featureData.hasAccess) {
        return (
            <div className="flex flex-col h-full items-center justify-center p-8 text-center space-y-4">
                <GitBranch className="w-16 h-16 text-muted-foreground" />
                <h1 className="text-2xl font-bold">Drip Campaigns</h1>
                <p className="text-muted-foreground max-w-md">Your current plan does not support Drip Campaigns. Upgrade your plan to unlock automated multi-step sequences.</p>
            </div>
        );
    }

    const campaigns = dripsData?.dripCampaigns || [];

    return (
        <div className="flex flex-col h-full overflow-hidden bg-muted/20">
            <header className="flex justify-between items-center px-8 py-6 bg-background border-b border-border">
                <div>
                    <h1 className="text-2xl font-bold text-foreground">Drip Campaigns</h1>
                    <p className="text-sm text-muted-foreground">Automate multi-step message sequences based on triggers</p>
                </div>
                <Button onClick={() => router.push('/drip-campaigns/new')}>
                    <Plus className="h-4 w-4 mr-2" /> Create Drip Campaign
                </Button>
            </header>

            <main className="flex-1 overflow-y-auto p-8">
                {campaigns.length === 0 ? (
                    <div className="text-center py-20 px-4 bg-background border border-dashed rounded-xl max-w-xl mx-auto">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-6 relative">
                            <GitBranch className="h-8 w-8 text-primary" />
                        </div>
                        <h2 className="text-xl font-bold mb-2">No Drip Campaigns Yet</h2>
                        <p className="text-muted-foreground mb-8">Set up automated sequences to nurture leads, recover abandoned carts, or onboard new users on completely autopilot.</p>
                        <Button onClick={() => router.push('/drip-campaigns/new')}>Create Your First Drip</Button>
                    </div>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {campaigns.map((c: any) => (
                            <Card key={c.id} className="hover:border-primary/50 transition-colors shadow-sm relative overflow-hidden">
                                {c.status === 'active' && <div className="absolute top-0 left-0 w-1 h-full bg-green-500" />}
                                <CardHeader className="pb-3 px-5 pt-5 flex flex-row items-center justify-between">
                                    <div>
                                        <CardTitle className="text-base truncate max-w-[200px]">{c.name}</CardTitle>
                                        <div className="flex items-center gap-2 mt-1">
                                            <Badge variant="outline" className="text-[10px] font-normal tracking-wide capitalize bg-background">
                                                {c.status}
                                            </Badge>
                                            {c.instance && <span className="text-[10px] text-muted-foreground truncate max-w-[100px]">{c.instance.instanceName}</span>}
                                        </div>
                                    </div>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical className="h-4 w-4" /></Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuItem onClick={() => toggleStatus(c.id, c.status)}>
                                                {c.status === 'active' ? <Pause className="w-4 h-4 mr-2" /> : <Play className="w-4 h-4 mr-2" />}
                                                {c.status === 'active' ? 'Pause Campaign' : 'Resume Campaign'}
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => router.push(`/drip-campaigns/${c.id}/builder`)}>
                                                <Edit className="w-4 h-4 mr-2" /> Edit Campaign
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => deleteCampaign(c.id)} className="text-red-600 focus:bg-red-50 focus:text-red-600">
                                                <Trash2 className="w-4 h-4 mr-2" /> Delete Campaign
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </CardHeader>
                                <CardContent className="px-5 pb-5">
                                    <div className="flex flex-col gap-1.5 mt-2">
                                        <div className="flex justify-between text-xs items-center bg-muted/50 p-2 rounded-md">
                                            <span className="text-muted-foreground">Trigger</span>
                                            <span className="font-medium bg-background border px-1.5 py-0.5 mb-0 rounded text-[10px] uppercase font-mono">{c.trigger?.type || 'Unknown'}</span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2 mt-4 items-center justify-between text-center pt-3 border-t border-border/50">
                                        <div className="flex flex-col">
                                            <span className="text-xl font-bold text-green-600 dark:text-green-500">{c.stats?.sent || 0}</span>
                                            <span className="text-[10px] uppercase text-muted-foreground font-semibold tracking-wider">Sent</span>
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-xl font-bold text-amber-600 dark:text-amber-500">{c.stats?.pending || 0}</span>
                                            <span className="text-[10px] uppercase text-muted-foreground font-semibold tracking-wider">Scheduled</span>
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-xl font-bold text-red-600 dark:text-red-500">{c.stats?.failed || 0}</span>
                                            <span className="text-[10px] uppercase text-muted-foreground font-semibold tracking-wider">Failed</span>
                                        </div>
                                    </div>

                                    <div className="text-[10px] text-muted-foreground mt-4 text-right">
                                        Created {new Date(c.createdAt).toLocaleDateString()}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}
