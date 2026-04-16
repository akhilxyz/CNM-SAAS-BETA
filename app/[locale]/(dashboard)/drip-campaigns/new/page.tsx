'use client';

import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import {
    Loader2, ArrowLeft, Terminal, Tag, Calendar, Webhook, CreditCard,
    Sheet, Users, Settings2, Clock, Copy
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
    { value: 'google_sheets', label: 'Google Sheets', icon: Sheet, description: 'Embed and link your sheet directly into the campaign workspace', color: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400' },
];

const generateAppsScriptCode = (sheetId: string, webhookUrl: string, colName: string) => `function onEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.source.getActiveSheet();
  var range = e.range;
  var startRow = range.getRow();
  var startCol = range.getColumn();
  var numRows = range.getNumRows();
  var numCols = range.getNumColumns();

  // Ignore header row edits
  if (startRow <= 1 && numRows === 1) return;

  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];

  // Map all column names (lowercase) to their 0-based index
  var headerMap = {};
  for (var h = 0; h < headers.length; h++) {
    if (headers[h]) headerMap[headers[h].toString().toLowerCase().trim()] = h;
  }

  // Check if the trigger column is in the edited range
  var editedCols = [];
  for (var i = 0; i < numCols; i++) {
    var cName = headers[startCol - 1 + i];
    if (cName) editedCols.push(cName.toString().toLowerCase().trim());
  }
  if (editedCols.indexOf("${colName.toLowerCase()}") === -1) return;

  // Try to find a dedicated phone column (common names)
  var phoneColIdx = -1;
  var phoneColCandidates = ["phone", "whatsapp", "whatsapp number", "mobile", "mobile number", "number", "phone number", "contact"];
  for (var p = 0; p < phoneColCandidates.length; p++) {
    if (headerMap[phoneColCandidates[p]] !== undefined) {
      phoneColIdx = headerMap[phoneColCandidates[p]];
      break;
    }
  }

  // Try to find a name column
  var nameColIdx = -1;
  var nameColCandidates = ["name", "full name", "contact name", "customer name", "client name"];
  for (var n = 0; n < nameColCandidates.length; n++) {
    if (headerMap[nameColCandidates[n]] !== undefined) {
      nameColIdx = headerMap[nameColCandidates[n]];
      break;
    }
  }

  for (var r = 0; r < numRows; r++) {
    var actualRow = startRow + r;
    if (actualRow <= 1) continue;

    // Get the full row data so we can read phone/name columns
    var rowData = sheet.getRange(actualRow, 1, 1, lastCol).getValues()[0];

    // Get trigger column value
    var triggerIdx = headerMap["${colName.toLowerCase()}"];
    var cellVal = (triggerIdx !== undefined) ? rowData[triggerIdx] : "";
    if (!cellVal) continue;

    // Phone: prefer dedicated phone column; fall back to trigger column value
    var phoneVal = (phoneColIdx !== -1) ? rowData[phoneColIdx] : cellVal;
    if (!phoneVal) continue;

    // Name: use name column if available
    var nameVal = (nameColIdx !== -1) ? rowData[nameColIdx] : "";

    var payload = {
      phone: String(phoneVal),       // backward compat field
      phoneValue: String(phoneVal),  // explicit phone (used by backend)
      name: String(nameVal),
      row: actualRow,
      sheetName: sheet.getName(),
      sheetId: "${sheetId}",
      columnName: "${colName}"
    };
    var options = { "method": "post", "contentType": "application/json", "payload": JSON.stringify(payload) };
    try { UrlFetchApp.fetch("${webhookUrl}", options); } catch(err) { Logger.log("Webhook error: " + err); }
  }
}`;

export default function CreateDripCampaignPage() {
    const router = useRouter();

    // Basic
    const [name, setName] = useState('');
    const [instanceId, setInstanceId] = useState('');

    // Trigger
    const [triggerType, setTriggerType] = useState('');
    const [triggerTagId, setTriggerTagId] = useState('');
    const [razorpayEvent, setRazorpayEvent] = useState('');
    const [webhookToken, setWebhookToken] = useState('');
    const [selectedSheetId, setSelectedSheetId] = useState('');
    const [triggerColumn, setTriggerColumn] = useState('');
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

    // Generate random token only on mount
    useEffect(() => {
        setWebhookToken(Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15));
    }, []);

    const { data: instancesData, isLoading: instancesLoading } = useSWR('/api/whatsapp/instances', fetcher);
    const { data: featureData, isLoading: isFeatureLoading } = useSWR('/api/features?name=isDripCampaignsEnabled', fetcher);
    const { data: tagsData } = useSWR('/api/tags', fetcher);
    const { data: sheetsData } = useSWR('/api/google-sheets', fetcher);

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
    const savedSheets = sheetsData?.sheets || [];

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
        if (triggerType === 'google_sheets') {
            if (!selectedSheetId) {
                toast.error('Please select a Google Sheet workspace.');
                return;
            }
            if (!triggerColumn.trim()) {
                toast.error('Please enter the trigger column name.');
                return;
            }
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
        if (triggerType === 'webhook') triggerConfig.webhookToken = webhookToken;
        if (triggerType === 'google_sheets') {
            triggerConfig.sheetId = selectedSheetId;
            triggerConfig.triggerColumn = triggerColumn.trim();
        }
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
                                            onClick={() => setTriggerType(opt.value)}
                                            className={`flex items-center gap-4 rounded-lg border p-4 text-left transition-all w-full
                                                ${isSelected ? `${opt.color} border-2` : 'border hover:bg-muted/50'}
                                                cursor-pointer`}
                                        >
                                            <div className={`p-2 rounded-md ${isSelected ? 'bg-background/80' : 'bg-muted'}`}>
                                                <Icon className="w-4 h-4" />
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium text-sm">{opt.label}</span>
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
                                <div className="space-y-3 pt-4 mt-2 border-t">
                                    <Label>Your Unique Webhook URL</Label>
                                    <div className="flex gap-2">
                                        <Input
                                            readOnly
                                            value={typeof window !== 'undefined' ? `${window.location.origin}/api/webhooks/drip/${webhookToken}` : ''}
                                            className="bg-muted font-mono text-xs flex-1"
                                        />
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                                navigator.clipboard.writeText(`${window.location.origin}/api/webhooks/drip/${webhookToken}`);
                                                toast.success('Copied URL to clipboard');
                                            }}
                                        >
                                            Copy
                                        </Button>
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-2">
                                        Send a POST request with a JSON payload <code className="bg-muted px-1 rounded text-[11px]">{"{ \"phone\": \"919876543210\" }"}</code> to this URL to automatically enroll the contact into the campaign.
                                    </p>
                                </div>
                            )}

                            {triggerType === 'google_sheets' && (
                                <div className="space-y-6 pt-4 mt-2 border-t">
                                    <div className="space-y-3 bg-muted/30 p-4 rounded-xl border">
                                        <Label className="text-base">1. Select your Google Sheet workspace</Label>
                                        <p className="text-sm text-muted-foreground">Choose from the saved workspaces you have added in the <strong>Plugins &rarr; Google Sheets</strong> section.</p>

                                        {savedSheets.length === 0 ? (
                                            <div className="flex items-center gap-3 p-3 rounded-lg border border-dashed bg-background text-sm text-muted-foreground">
                                                <span>No workspaces saved yet.</span>
                                                <a href="/plugins" className="text-emerald-600 underline text-xs ml-auto hover:no-underline">Go to Plugins &rarr;</a>
                                            </div>
                                        ) : (
                                            <Select value={selectedSheetId} onValueChange={setSelectedSheetId}>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select a saved workspace…" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {savedSheets.map((sheet: any) => (
                                                        <SelectItem key={sheet.id} value={sheet.id}>
                                                            {sheet.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        )}
                                    </div>
                                    {selectedSheetId && (
                                        <div className="space-y-3 pt-4 border-t">
                                            <Label className="text-base">2. Trigger Column</Label>
                                            <p className="text-sm text-muted-foreground">Select the column name (exact text) that contains the phone number. When this column is updated in a row, the campaign will trigger.</p>
                                            <Input
                                                value={triggerColumn}
                                                onChange={(e) => setTriggerColumn(e.target.value)}
                                                placeholder="e.g. Phone, WhatsApp Number, tags"
                                            />
                                        </div>
                                    )}

                                    {selectedSheetId && triggerColumn.trim() && (
                                        <div className="space-y-3 pt-4 border-t">
                                            <Label className="text-base">3. Setup Apps Script in your Sheet</Label>
                                            <p className="text-sm text-muted-foreground leading-relaxed">
                                                <strong>Instant Trigger Script:</strong><br />
                                                When configuring the Google Sheet in your UI, once you type out your trigger column, a new &quot;Setup Apps Script in your Sheet&quot; section will appear! It contains a ready-to-copy Apps Script that is dynamically configured for your specific sheet and webhook URL. Just copy that code snippet, paste it into your Google Sheet&apos;s &quot;Extensions &rarr; Apps Script&quot; editor, and save!
                                            </p>
                                            <div className="relative">
                                                <pre className="bg-muted p-4 rounded-lg overflow-x-auto text-xs font-mono border text-muted-foreground h-48 overflow-y-auto">
                                                    {generateAppsScriptCode(
                                                        selectedSheetId,
                                                        (process.env.NEXT_PUBLIC_APP_URL || (typeof window !== 'undefined' ? window.location.origin : '')) + '/api/webhooks/google-sheets',
                                                        triggerColumn.trim()
                                                    )}
                                                </pre>
                                                <Button
                                                    size="sm"
                                                    variant="secondary"
                                                    className="absolute top-2 right-2"
                                                    onClick={() => {
                                                        const code = generateAppsScriptCode(
                                                            selectedSheetId,
                                                            (process.env.NEXT_PUBLIC_APP_URL || window.location.origin) + '/api/webhooks/google-sheets',
                                                            triggerColumn.trim()
                                                        );
                                                        navigator.clipboard.writeText(code);
                                                        toast.success('Script copied to clipboard!');
                                                    }}
                                                >
                                                    <Copy className="h-4 w-4 mr-2" />
                                                    Copy Script
                                                </Button>
                                            </div>
                                            <p className="text-xs text-amber-600 dark:text-amber-500 bg-amber-500/10 p-2 rounded border border-amber-500/20">
                                                <strong>Testing Locally?</strong> If you are running this app on localhost, Google's servers cannot reach your computer. You must use a tool like <strong>ngrok</strong> or replace the localhost URL in the script with your production URL to test.
                                            </p>
                                        </div>
                                    )}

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
