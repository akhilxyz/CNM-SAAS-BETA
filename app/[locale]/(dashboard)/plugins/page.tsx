'use client';

import React from 'react';
import useSWR from 'swr';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Puzzle, Sheet, ShoppingBag, Lock, ArrowRight, Sparkles, Loader2, Mail } from 'lucide-react';
import { useRouter } from 'next/navigation';

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch');
    return res.json();
};

const PLUGINS = [
    {
        id: 'google_sheets',
        name: 'Google Sheets',
        description: 'Save multiple Google Sheet workspaces and access them from the CRM. Use them to trigger Drip Campaigns from new sheet rows.',
        icon: Sheet,
        iconColor: 'text-emerald-600',
        iconBg: 'bg-emerald-500/10',
        href: '/plugins/google-sheets',
        featureFlag: 'isGoogleSheetsEnabled',
        badge: 'Popular',
    },
    {
        id: 'woocommerce',
        name: 'WooCommerce',
        description: 'Connect your WooCommerce store to automate order notifications and drip campaigns triggered by purchases.',
        icon: ShoppingBag,
        iconColor: 'text-orange-600',
        iconBg: 'bg-orange-500/10',
        href: '/woocommerce',
        featureFlag: 'isWooCommerceEnabled',
        badge: null,
    },
    {
        id: 'ai_agent',
        name: 'AI Agent',
        description: 'Enable an AI-powered assistant to automatically respond to incoming WhatsApp messages using your configured knowledge base.',
        icon: Sparkles,
        iconColor: 'text-purple-600',
        iconBg: 'bg-purple-500/10',
        href: '/settings/ai',
        featureFlag: 'isAiEnabled',
        badge: 'Hot',
    },
];

export default function PluginsPage() {
    const router = useRouter();
    const { data: team, isLoading } = useSWR('/api/team', fetcher);

    const plan = team?.plan || {};

    const isEnabled = (flag: string) => !!(plan as any)?.[flag];

    if (isLoading) {
        return (
            <div className="flex h-full items-center justify-center">
                <Loader2 className="animate-spin w-8 h-8 text-muted-foreground" />
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-muted/20">
            <header className="px-8 py-6 bg-background border-b sticky top-0 z-10 flex items-center gap-4">
                <div className="p-2 bg-primary/10 rounded-lg">
                    <Puzzle className="w-6 h-6 text-primary" />
                </div>
                <div>
                    <h1 className="text-2xl font-bold">Plugins</h1>
                    <p className="text-sm text-muted-foreground">Extend your CRM capabilities with powerful integrations.</p>
                </div>
            </header>

            <main className="flex-1 overflow-y-auto p-8">
                <div className="max-w-4xl mx-auto">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {PLUGINS.map((plugin) => {
                            const Icon = plugin.icon;
                            const enabled = isEnabled(plugin.featureFlag);
                            return (
                                <Card
                                    key={plugin.id}
                                    className={`relative transition-all duration-200 ${enabled ? 'hover:shadow-md cursor-pointer' : 'opacity-75'}`}
                                    onClick={() => enabled && router.push(plugin.href)}
                                >
                                    {plugin.badge && (
                                        <Badge
                                            className="absolute top-4 right-4 text-[10px] bg-emerald-500 text-white"
                                        >
                                            {plugin.badge}
                                        </Badge>
                                    )}
                                    {!enabled && (
                                        <div className="absolute top-4 right-4">
                                            <Lock className="w-4 h-4 text-muted-foreground" />
                                        </div>
                                    )}

                                    <CardHeader className="pb-3">
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className={`p-2.5 rounded-xl ${plugin.iconBg}`}>
                                                <Icon className={`w-5 h-5 ${plugin.iconColor}`} />
                                            </div>
                                            <CardTitle className="text-base">{plugin.name}</CardTitle>
                                        </div>
                                        <CardDescription className="text-sm leading-relaxed">
                                            {plugin.description}
                                        </CardDescription>
                                    </CardHeader>

                                    <CardContent>
                                        {enabled ? (
                                            <Button
                                                size="sm"
                                                className="gap-2"
                                                onClick={(e) => { e.stopPropagation(); router.push(plugin.href); }}
                                            >
                                                Open Plugin <ArrowRight className="w-3.5 h-3.5" />
                                            </Button>
                                        ) : (
                                            <div className="flex flex-col gap-3">
                                                <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 border border-dashed text-sm text-muted-foreground">
                                                    <Lock className="w-4 h-4 shrink-0" />
                                                    <span>Not included in your current plan.</span>
                                                </div>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="gap-2 w-fit"
                                                    asChild
                                                >
                                                    <a href="mailto:support@cnmflow.com?subject=Plugin Upgrade Request">
                                                        <Mail className="w-3.5 h-3.5" />
                                                        Contact Admin to Upgrade
                                                    </a>
                                                </Button>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                </div>
            </main>
        </div>
    );
}
