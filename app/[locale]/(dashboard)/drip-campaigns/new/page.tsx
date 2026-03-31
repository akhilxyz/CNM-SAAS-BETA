'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import {
    Loader2, ArrowLeft, Terminal, Tag, Calendar, Webhook, CreditCard,
    Sheet, Users, Settings2, Clock
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch');
    return res.json();
};

const RAZORPAY_EVENTS = [
    { value: 'payment.captured', label: 'Payment Captured' },
    { value: 'payment.failed', label: 'Payment Failed' },
    { value: 'subscription.activated', label: 'Subscription Activated' },
    { value: 'subscription.charged', label: 'Subscription Charged' },
    { value: 'subscription.cancelled', label: 'Subscription Cancelled' },
    { value: 'order.paid', label: 'Order Paid' },
    { value: 'refund.created', label: 'Refund Created' },
];

const TRIGGER_OPTIONS = [
    { value: 'tag_added', label: 'Contact Tag Added', icon: Tag, description: 'Fires when a specific tag is added to any contact', color: 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-400' },
    { value: 'contact_created', label: 'New Contact Created', icon: Users, description: 'Fires when a new contact is added to the CRM', color: 'bg-green-500/10 border-green-500/30 text-green-700 dark:text-green-400' },
    { value: 'specific_date', label: 'Specific Date & Time', icon: Calendar, description: 'Schedule a one-time broadcast at a fixed date/time', color: 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400' },
    { value: 'manual', label: 'Manual Enrollment', icon: Users, description: 'Manually add contacts after publishing', color: 'bg-slate-500/10 border-slate-500/30 text-slate-700 dark:text-slate-400' },
    { value: 'razorpay', label: 'Razorpay Event', icon: CreditCard, description: 'Fires on payment, subscription, or order events', color: 'bg-purple-500/10 border-purple-500/30 text-purple-700 dark:text-purple-400' },
    { value: 'webhook', label: 'External Webhook / API', icon: Webhook, description: 'A unique URL is generated — call it from any system', color: 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-400' },
    { value: 'google_sheets', label: 'Google Sheets', icon: Sheet, description: 'New row added with a phone number auto-enrolls the contact', color: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400', soon: true },
];

export default function CreateDripCampaignPage() {
    const router = useRouter();

    // Basic
    const [name, setName] = useState('');
    const [instanceId, setInstanceId] = useState('');

    // Trigger
    const [triggerType, setTriggerType] = useState('');
    const [triggerTagId, setTriggerTagId] = useState('');
    const [razorpayEvent, setRazorpayEvent] = useState('');
    const [specificDate, setSpecificDate] = useState('');
    const [specificTime, setSpecificTime] = useState('');
    const [audienceMode, setAudienceMode] = useState<'all' | 'tags'>('all');
    const [audienceTagIds, setAudienceTagIds] = useState<number[]>([]);

    // Settings
    const [timezone, setTimezone] = useState('Asia/Kolkata');
    const [timeWindowEnabled, setTimeWindowEnabled] = useState(false);
    const [timeWindowDate, setTimeWindowDate] = useState('');
    const [timeWindowStart, setTimeWindowStart] = useState('09:00');
    const [timeWindowEnd, setTimeWindowEnd] = useState('21:00');
    const [reEntryDays, setReEntryDays] = useState('0');
    const [rateLimitPerMin, setRateLimitPerMin] = useState('20');

    const [isSaving, setIsSaving] = useState(false);

    const { data: instancesData, isLoading: instancesLoading } = useSWR('/api/whatsapp/instances', fetcher);
    const { data: featureData, isLoading: isFeatureLoading } = useSWR('/api/features?name=isDripCampaignsEnabled', fetcher);
    const { data: tagsData } = useSWR('/api/tags', fetcher);

    if (isFeatureLoading || instancesLoading) {
        return <div className="flex h-full items-center justify-center"><Loader2 className="animate-spin text-muted-foreground w-8 h-8" /></div>;
    }

    if (featureData && !featureData.hasAccess) {
        return (
            <div className="flex flex-col h-full items-center justify-center p-8 text-center space-y-4">
                <Terminal className="w-16 h-16 text-muted-foreground" />
                <h1 className="text-2xl font-bold">Drip Campaigns</h1>
                <p className="text-muted-foreground max-w-md">Your current plan does not support Drip Campaigns. Upgrade to unlock automated multi-step sequences.</p>
                <Button variant="outline" onClick={() => router.back()}>Go Back</Button>
            </div>
        );
    }

    const availableInstances = instancesData?.instances || [];
    const tagsList = tagsData || [];

    const handleCreate = async () => {
        if (!name.trim() || !instanceId) {
            toast.error('Please enter a campaign name and select a WhatsApp instance.');
            return;
        }
        if (!triggerType) {
            toast.error('Please select a trigger type.');
            return;
        }
        if (triggerType === 'tag_added' && !triggerTagId) {
            toast.error('Please select a tag to watch.');
            return;
        }
        if (triggerType === 'razorpay' && !razorpayEvent) {
            toast.error('Please select a Razorpay event.');
            return;
        }
        if (triggerType === 'specific_date') {
            if (!specificDate || !specificTime) {
                toast.error('Please set both date and time for scheduled trigger.');
                return;
            }
            if (audienceMode === 'tags' && audienceTagIds.length === 0) {
                toast.error('Please select at least one tag for the scheduled audience.');
                return;
            }
        }

        // Build triggerConfig
        const triggerConfig: Record<string, any> = { type: triggerType };
        if (triggerType === 'tag_added') triggerConfig.tagId = parseInt(triggerTagId);
        if (triggerType === 'razorpay') triggerConfig.razorpayEvent = razorpayEvent;
        if (triggerType === 'specific_date') {
            triggerConfig.scheduledAt = new Date(`${specificDate}T${specificTime}:00`).toISOString();
            triggerConfig.audienceMode = audienceMode;
            triggerConfig.audienceTagIds = audienceTagIds;
        }

        setIsSaving(true);
        try {
            const res = await fetch('/api/drip-campaigns/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: name.trim(),
                    instanceId,
                    type: triggerType === 'specific_date' ? 'schedule' : 'event',
                    triggerConfig,
                    timezone,
                    rateLimitPerMin: parseInt(rateLimitPerMin) || 20,
                    timeWindowStart: timeWindowEnabled ? timeWindowStart : undefined,
                    timeWindowEnd: timeWindowEnabled ? timeWindowEnd : undefined,
                    // pass specific date into triggerConfig if set
                    ...(timeWindowEnabled && timeWindowDate ? { timeWindowDate } : {}),
                    reEntryDays: parseInt(reEntryDays) || 0,
                    goalConfig: { type: 'none', action: 'stop' },
                }),
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to create campaign');

            toast.success('Campaign created! Opening flow builder…');
            router.push(`/drip-campaigns/${data.campaignId}/builder`);
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setIsSaving(false);
        }
    };

    const selectedTrigger = TRIGGER_OPTIONS.find(t => t.value === triggerType);

    return (
        <div className="flex flex-col h-full overflow-hidden bg-muted/20">
            <header className="flex justify-between items-center px-8 py-6 bg-background border-b sticky top-0 z-10">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => router.push('/drip-campaigns')}>
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold">Create New Drip Campaign</h1>
                        <p className="text-sm text-muted-foreground">Configure the trigger, settings, then build your flow</p>
                    </div>
                </div>
            </header>

            <main className="flex-1 overflow-y-auto p-8">
                <div className="max-w-2xl mx-auto space-y-6">

                    {/* ── Campaign Details ── */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Campaign Details</CardTitle>
                            <CardDescription>Name it and assign a WhatsApp sending number.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label>Campaign Name</Label>
                                <Input
                                    placeholder="e.g. Abandoned Cart Recovery"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>WhatsApp Instance</Label>
                                <Select value={instanceId} onValueChange={setInstanceId}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select sending number" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {availableInstances.map((inst: any) => (
                                            <SelectItem key={inst.id} value={inst.id.toString()}>
                                                {inst.instanceName} <span className="text-muted-foreground text-xs ml-1">({inst.connectionType})</span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ── Trigger Selection ── */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Entry Trigger</CardTitle>
                            <CardDescription>What event starts this campaign for each contact?</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 gap-2">
                                {TRIGGER_OPTIONS.map((opt) => {
                                    const Icon = opt.icon;
                                    const isSelected = triggerType === opt.value;
                                    return (
                                        <button
                                            key={opt.value}
                                            disabled={opt.soon}
                                            onClick={() => !opt.soon && setTriggerType(opt.value)}
                                            className={`flex items-center gap-4 rounded-lg border p-4 text-left transition-all w-full
                                                ${isSelected ? `${opt.color} border-2` : 'border hover:bg-muted/50'}
                                                ${opt.soon ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                                        >
                                            <div className={`p-2 rounded-md ${isSelected ? 'bg-background/80' : 'bg-muted'}`}>
                                                <Icon className="w-4 h-4" />
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium text-sm">{opt.label}</span>
                                                    {opt.soon && <Badge variant="secondary" className="text-[10px] py-0">Soon</Badge>}
                                                </div>
                                                <span className="text-xs text-muted-foreground">{opt.description}</span>
                                            </div>
                                            {isSelected && <div className="w-2 h-2 rounded-full bg-current shrink-0" />}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* ── Trigger-specific config ── */}
                            {triggerType === 'tag_added' && (
                                <div className="space-y-2 pt-2 border-t">
                                    <Label>Watch for Tag</Label>
                                    <Select value={triggerTagId} onValueChange={setTriggerTagId}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select tag to watch…" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {tagsList.map((tag: any) => (
                                                <SelectItem key={tag.id} value={tag.id.toString()}>
                                                    <div className="flex items-center gap-2">
                                                        <span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: tag.color || '#888' }} />
                                                        {tag.name}
                                                    </div>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-xs text-muted-foreground">Any contact who receives this tag will automatically enter the campaign.</p>
                                </div>
                            )}

                            {triggerType === 'razorpay' && (
                                <div className="space-y-2 pt-2 border-t">
                                    <Label>Razorpay Event</Label>
                                    <Select value={razorpayEvent} onValueChange={setRazorpayEvent}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select event…" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {RAZORPAY_EVENTS.map(ev => (
                                                <SelectItem key={ev.value} value={ev.value}>{ev.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-xs text-muted-foreground">
                                        Point your Razorpay webhook to: <code className="bg-muted px-1 rounded text-[11px]">/api/webhooks/razorpay-drip</code>
                                    </p>
                                </div>
                            )}

                            {triggerType === 'specific_date' && (
                                <div className="space-y-3 pt-2 border-t">
                                    <Label>Schedule Date & Time</Label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs text-muted-foreground">Date</Label>
                                            <Input
                                                type="date"
                                                value={specificDate}
                                                onChange={(e) => setSpecificDate(e.target.value)}
                                                min={new Date().toISOString().split('T')[0]}
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs text-muted-foreground">Time</Label>
                                            <Input
                                                type="time"
                                                value={specificTime}
                                                onChange={(e) => setSpecificTime(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <p className="text-xs text-muted-foreground">Campaign fires once at this date and time. Timezone is set below.</p>

                                    <div className="pt-4 mt-2 border-t space-y-3">
                                        <Label>Select Target Audience</Label>
                                        <RadioGroup value={audienceMode} onValueChange={(val: 'all' | 'tags') => setAudienceMode(val)} className="flex items-center gap-6">
                                            <div className="flex items-center space-x-2">
                                                <RadioGroupItem value="all" id="r-all" />
                                                <Label htmlFor="r-all" className="font-normal cursor-pointer">All Contacts</Label>
                                            </div>
                                            <div className="flex items-center space-x-2">
                                                <RadioGroupItem value="tags" id="r-tags" />
                                                <Label htmlFor="r-tags" className="font-normal cursor-pointer">Specific Tags Only</Label>
                                            </div>
                                        </RadioGroup>

                                        {audienceMode === 'tags' && (
                                            <div className="p-3 bg-muted/40 rounded-lg border">
                                                {tagsList.length === 0 ? (
                                                    <p className="text-xs text-muted-foreground italic">No tags found. Go to the CRM to create tags.</p>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {tagsList.map((tag: any) => (
                                                            <label key={tag.id} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted/60 p-1.5 rounded-md transition-colors pr-3 border border-transparent hover:border-border">
                                                                <Checkbox
                                                                    checked={audienceTagIds.includes(tag.id)}
                                                                    onCheckedChange={(checked) => {
                                                                        if (checked) setAudienceTagIds([...audienceTagIds, tag.id]);
                                                                        else setAudienceTagIds(audienceTagIds.filter(id => id !== tag.id));
                                                                    }}
                                                                />
                                                                <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: tag.color || '#888' }} />
                                                                {tag.name}
                                                            </label>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {triggerType === 'webhook' && (
                                <div className="pt-2 border-t">
                                    <p className="text-xs text-muted-foreground">
                                        After creating the campaign, go to its settings to generate a unique webhook URL. Any system can POST to it with a contact phone number to enroll.
                                    </p>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* ── Advanced Settings ── */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <Settings2 className="w-4 h-4 text-muted-foreground" />
                                <CardTitle className="text-base">Settings</CardTitle>
                            </div>
                            <CardDescription>Sending rate, timezone, time window, re-entry rules.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            {/* Timezone */}
                            <div className="space-y-2">
                                <Label>Timezone</Label>
                                <Select value={timezone} onValueChange={setTimezone}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Asia/Kolkata">Asia/Kolkata (IST +5:30)</SelectItem>
                                        <SelectItem value="UTC">UTC</SelectItem>
                                        <SelectItem value="America/New_York">America/New_York (ET)</SelectItem>
                                        <SelectItem value="America/Los_Angeles">America/Los_Angeles (PT)</SelectItem>
                                        <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
                                        <SelectItem value="Asia/Dubai">Asia/Dubai (GST +4)</SelectItem>
                                        <SelectItem value="Asia/Singapore">Asia/Singapore (SGT +8)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Send Rate */}
                            <div className="space-y-2">
                                <Label>Send Rate Limit</Label>
                                <div className="flex items-center gap-3">
                                    <Input
                                        type="number"
                                        value={rateLimitPerMin}
                                        onChange={(e) => setRateLimitPerMin(e.target.value)}
                                        className="w-24"
                                        min="1"
                                        max="200"
                                    />
                                    <span className="text-sm text-muted-foreground">messages / minute</span>
                                </div>
                            </div>

                            {/* Time Window */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <Label>Time Window</Label>
                                        <p className="text-xs text-muted-foreground">Only send during specific hours (and optionally a specific date)</p>
                                    </div>
                                    <Switch checked={timeWindowEnabled} onCheckedChange={setTimeWindowEnabled} />
                                </div>
                                {timeWindowEnabled && (
                                    <div className="space-y-3 pl-1">
                                        {/* Optional specific date */}
                                        <div className="space-y-1.5">
                                            <Label className="text-xs text-muted-foreground flex items-center gap-1">
                                                <Calendar className="w-3 h-3" /> Specific Date <span className="text-muted-foreground/50">(optional — leave blank for daily)</span>
                                            </Label>
                                            <Input
                                                type="date"
                                                value={timeWindowDate}
                                                onChange={(e) => setTimeWindowDate(e.target.value)}
                                                min={new Date().toISOString().split('T')[0]}
                                                placeholder="Any date"
                                            />
                                            {timeWindowDate && (
                                                <p className="text-xs text-blue-600 dark:text-blue-400">
                                                    Messages will only be sent on {new Date(timeWindowDate).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} between the hours below.
                                                </p>
                                            )}
                                        </div>
                                        {/* Time range */}
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <Label className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> Start time</Label>
                                                <Input type="time" value={timeWindowStart} onChange={(e) => setTimeWindowStart(e.target.value)} />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> End time</Label>
                                                <Input type="time" value={timeWindowEnd} onChange={(e) => setTimeWindowEnd(e.target.value)} />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Re-entry */}
                            <div className="space-y-2">
                                <Label>Re-entry After</Label>
                                <div className="flex items-center gap-3">
                                    <Input
                                        type="number"
                                        value={reEntryDays}
                                        onChange={(e) => setReEntryDays(e.target.value)}
                                        className="w-24"
                                        min="0"
                                    />
                                    <span className="text-sm text-muted-foreground">
                                        days <span className="text-muted-foreground/60">(0 = no re-entry allowed)</span>
                                    </span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="flex justify-end pt-2 pb-8">
                        <Button
                            onClick={handleCreate}
                            disabled={isSaving || !name || !instanceId || !triggerType}
                            className="min-w-[180px]"
                            size="lg"
                        >
                            {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                            Create & Open Builder
                        </Button>
                    </div>
                </div>
            </main>
        </div>
    );
}
