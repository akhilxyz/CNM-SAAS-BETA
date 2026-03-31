'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { toast } from 'sonner';
import { Trash2, LogOut, QrCode, Plus, Smartphone, Settings as SettingsIcon, MoreVertical, Info, RefreshCw, Signal, Globe, Zap, Loader2, Sparkles } from 'lucide-react';
import PusherClient from 'pusher-js';
import useSWR from 'swr';
import { useTranslations } from 'next-intl';
import EmbeddedSignupButton from '@/components/whatsapp/EmbeddedSignupButton';
import EmbeddedInstanceCard from '@/components/whatsapp/EmbeddedInstanceCard';
import type { EmbeddedInstanceData } from '@/components/whatsapp/EmbeddedInstanceCard';

type TeamData = { id: number; };

type InstanceDetailItem = {
    dbId: number;
    instanceName: string;
    evolutionInstanceId: string | null;
    owner: string | null;
    profileName: string | null;
    profilePictureUrl: string | null;
    status: string;
    token: string | null;
    number?: string;
    integration?: string;
};

type QrCodeApiResponse = {
    base64: string | null;
};

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) {
        let err = new Error('An error occurred while fetching the data.');
        try { const data = await res.json(); if (data.error) err.message = data.error; } catch (e) { }
        throw err;
    }
    return res.json();
};

function ConnectInstanceForm({ onSuccess, onCancel }: { onSuccess: () => void; onCancel: () => void; }) {
    const t = useTranslations('Settings');
    const [instanceName, setInstanceName] = useState('');
    const [number, setNumber] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [connectionType, setConnectionType] = useState<"WHATSAPP-BAILEYS" | "WHATSAPP-BUSINESS">("WHATSAPP-BUSINESS");
    const [metaToken, setMetaToken] = useState("");
    const [metaBusinessId, setMetaBusinessId] = useState("");
    const [metaPhoneNumberId, setMetaPhoneNumberId] = useState("");

    const [metaAppId, setMetaAppId] = useState("");
    const [metaAppSecret, setMetaAppSecret] = useState("");
    const [isRegisteringWebhook, setIsRegisteringWebhook] = useState(false);

    const handleAutoRegisterWebhook = async () => {
        if (!metaAppId || !metaAppSecret) {
            toast.error(t('app_id_secret_required') || "App ID and Secret are required");
            return;
        }
        setIsRegisteringWebhook(true);
        try {
            const res = await fetch('/api/meta/webhook/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ appId: metaAppId, appSecret: metaAppSecret })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Registration failed");

            toast.success(data.message || "Webhook Registered Successfully!");
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setIsRegisteringWebhook(false);
        }
    };

    const [rejectCalls, setRejectCalls] = useState(false);
    const [ignoreGroups, setIgnoreGroups] = useState(true);
    const [alwaysOnline, setAlwaysOnline] = useState(true);
    const [readMessages, setReadMessages] = useState(false);
    const [readStatus, setReadStatus] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        try {
            const payload = {
                instanceName,
                integration: connectionType,
                ...(connectionType === "WHATSAPP-BAILEYS"
                    ? {
                        number,
                        rejectCalls,
                        ignoreGroups,
                        alwaysOnline,
                        readMessages,
                        readStatus
                    }
                    : { metaToken, metaAppId, metaAppSecret, metaBusinessId, metaPhoneNumberId }
                )
            };

            const response = await fetch('/api/instance/setup', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.error || t('failed_to_connect_toast'));

            if (connectionType === 'WHATSAPP-BUSINESS' && metaBusinessId && metaToken) {
                try {
                    const params = new URLSearchParams();
                    params.append('subscribed_fields', 'messages,message_template_status_update');

                    const webhookResponse = await fetch(`https://graph.facebook.com/v18.0/${metaBusinessId}/subscribed_apps`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${metaToken}`
                        },
                        body: params
                    });

                    if (!webhookResponse.ok) {
                        const errData = await webhookResponse.json().catch(() => ({}));
                        console.warn('Failed to auto-subscribe webhook:', errData);
                        toast.warning(t('webhook_auto_connect_failed') || "Instance created, but failed to auto-enable webhooks. Please check permissions.");
                    } else {
                        toast.success(t('webhook_auto_connect_success') || "Webhooks enabled automatically!");
                    }
                } catch (webhookErr) {
                    console.error("Error auto-subscribing webhook:", webhookErr);
                    // Don't fail the main flow
                }
            }

            toast.success(t('instance_created_success_toast'));
            onSuccess();

        } catch (err: any) {
            setError(err.message);
            setIsLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6 pt-4">
            <div className="space-y-2">
                <Label htmlFor="instanceNameFormModal">{t('instance_name_label')}</Label>
                <Input id="instanceNameFormModal" value={instanceName} onChange={(e) => setInstanceName(e.target.value)} placeholder={t('instance_name_placeholder')} required disabled={isLoading && !error} />
            </div>

            <Tabs defaultValue="WHATSAPP-BUSINESS" onValueChange={(v) => setConnectionType(v as any)} className="w-full">
                {/* <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="WHATSAPP-BAILEYS">{t('whatsapp_web_tab')}</TabsTrigger>
                    <TabsTrigger value="WHATSAPP-BUSINESS">{t('official_api_waba_tab')}</TabsTrigger>
                </TabsList> */}

                {/* <TabsContent value="WHATSAPP-BAILEYS" className="space-y-4 pt-4">
                    <div className="space-y-2">
                        <Label htmlFor="numberFormModal">{t('whatsapp_number_label')}</Label>
                        <Input id="numberFormModal" value={number} onChange={(e) => setNumber(e.target.value)} placeholder={t('whatsapp_number_placeholder')} disabled={isLoading && !error} />
                    </div>

                    <div className="space-y-3 pt-2">
                        <Label className="text-sm font-medium text-muted-foreground mb-2 block">{t('preferences_label')}</Label>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="flex items-center space-x-2">
                                <Checkbox id="rejectCalls" checked={rejectCalls} onCheckedChange={(c) => setRejectCalls(c as boolean)} />
                                <Label htmlFor="rejectCalls" className="font-normal cursor-pointer">{t('reject_calls_checkbox')}</Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <Checkbox id="alwaysOnline" checked={alwaysOnline} onCheckedChange={(c) => setAlwaysOnline(c as boolean)} />
                                <Label htmlFor="alwaysOnline" className="font-normal cursor-pointer">{t('always_online_checkbox')}</Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <Checkbox id="readMessages" checked={readMessages} onCheckedChange={(c) => setReadMessages(c as boolean)} />
                                <Label htmlFor="readMessages" className="font-normal cursor-pointer">{t('read_messages_checkbox')}</Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <Checkbox id="readStatus" checked={readStatus} onCheckedChange={(c) => setReadStatus(c as boolean)} />
                                <Label htmlFor="readStatus" className="font-normal cursor-pointer">{t('read_status_checkbox')}</Label>
                            </div>
                        </div>
                    </div>
                </TabsContent> */}

                <TabsContent value="WHATSAPP-BUSINESS" className="space-y-4 pt-4">
                    <Alert className="bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
                        <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <AlertTitle className="text-blue-800 dark:text-blue-300">{t('meta_configuration_title')}</AlertTitle>
                        <AlertDescription className="text-xs text-blue-700 dark:text-blue-400 mt-1">
                            {t('meta_configuration_desc')}<br />
                            <code className="bg-black/10 dark:bg-black/30 px-1 rounded select-all">{process.env.NEXT_PUBLIC_EVOLUTION_WEBHOOK_URL + '/webhook/meta' || ''}</code><br />
                            {t('verify_token_label')} <code className="bg-black/10 dark:bg-black/30 px-1 rounded select-all">{process.env.NEXT_PUBLIC_EVOLUTION_WEBHOOK_TOKEN || ''}</code>
                        </AlertDescription>
                    </Alert>

                    <div className="space-y-4 pt-4 border-t border-blue-200 dark:border-blue-800">
                        <div>
                            <h4 className="text-sm font-semibold text-blue-800 dark:text-blue-300 flex items-center gap-2">
                                <Zap className="h-4 w-4" /> {t('auto_configure_webhook_title') || "Auto-Configure App Webhook (Optional)"}
                            </h4>
                            <p className="text-xs text-blue-700 dark:text-blue-400 mt-1">
                                {t('auto_configure_webhook_desc') || "Instead of manual setup, provide your App ID & Secret to automatically register the webhook."}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label className="text-xs">{t('meta_app_id_label') || "Meta App ID"}</Label>
                                <Input
                                    value={metaAppId}
                                    onChange={(e) => setMetaAppId(e.target.value)}
                                    placeholder="123456789"
                                    className="h-8 text-xs"
                                    disabled={isLoading || isRegisteringWebhook}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs">{t('meta_app_secret_label') || "Meta App Secret"}</Label>
                                <Input
                                    type="password"
                                    value={metaAppSecret}
                                    onChange={(e) => setMetaAppSecret(e.target.value)}
                                    placeholder="e.g. 32-char secret"
                                    className="h-8 text-xs"
                                    disabled={isLoading || isRegisteringWebhook}
                                />
                            </div>
                        </div>
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            className="w-full bg-blue-100 text-blue-800 hover:bg-blue-200 dark:bg-blue-900/40 dark:text-blue-200"
                            onClick={handleAutoRegisterWebhook}
                            disabled={!metaAppId || !metaAppSecret || isRegisteringWebhook}
                        >
                            {isRegisteringWebhook ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <RefreshCw className="h-3 w-3 mr-2" />}
                            {t('auto_register_btn') || "Auto-Register Webhook"}
                        </Button>
                    </div>

                    <div className="space-y-2 pt-2 border-t">
                        <Label>{t('phone_number_id_label')}</Label>
                        <Input value={metaPhoneNumberId} onChange={(e) => setMetaPhoneNumberId(e.target.value)} placeholder={t('phone_number_id_placeholder')} required={connectionType === "WHATSAPP-BUSINESS"} disabled={isLoading && !error} />
                    </div>
                    <div className="space-y-2">
                        <Label>{t('business_account_id_label')}</Label>
                        <Input autoComplete="off" value={metaBusinessId} onChange={(e) => setMetaBusinessId(e.target.value)} placeholder={t('business_account_id_placeholder')} required={connectionType === "WHATSAPP-BUSINESS"} disabled={isLoading && !error} />
                    </div>
                    <div className="space-y-2">
                        <Label>{t('system_user_token_label')}</Label>
                        <Input type="password" value={metaToken} onChange={(e) => setMetaToken(e.target.value)} placeholder={t('system_user_token_placeholder')} required={connectionType === "WHATSAPP-BUSINESS"} disabled={isLoading && !error} />
                    </div>
                </TabsContent>
            </Tabs>

            <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading}>{t('cancel_btn')}</Button>
                <Button type="submit" disabled={isLoading}>{isLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}{isLoading ? t('creating_instance_btn') : t('create_instance_btn')}</Button>
            </div>
            {error && (<p className="text-destructive text-center mt-4 text-sm bg-destructive/10 p-2 rounded">{error}</p>)}
        </form>
    );
}

function InstanceCard({ details, mutateDetails }: { details: InstanceDetailItem; mutateDetails: () => void }) {
    const t = useTranslations('Settings');
    const [showQrModal, setShowQrModal] = useState(false);
    const [qrCode, setQrCode] = useState<string | null>(null);
    const [pairingCode, setPairingCode] = useState<string | null>(null);
    const [pairingNumber, setPairingNumber] = useState('');
    const [qrLoading, setQrLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const { data: teamData } = useSWR<TeamData>('/api/team', fetcher);
    const teamId = teamData?.id;
    const [error, setError] = useState<string | null>(null);
    const [connectionMethod, setConnectionMethod] = useState<'qrcode' | 'pairing'>('qrcode');

    const connectInstance = async () => {
        setQrLoading(true); setQrCode(null); setPairingCode(null); setError(null);
        const identifier = details.instanceName;
        try {
            let url = `/api/instance/connect?instanceName=${encodeURIComponent(identifier)}`;
            if (connectionMethod === 'pairing' && pairingNumber) {
                // Formatting number: ensure it has only digits
                const cleanNumber = pairingNumber.replace(/\D/g, '');
                if (cleanNumber.length < 10) throw new Error(t('invalid_phone_number_error'));
                url += `&number=${cleanNumber}`;
            }

            const response = await fetch(url);
            const data: any = await response.json();

            if (!response.ok) throw new Error(data.error || t('could_not_load_connection_data_error'));

            if (data.pairingCode || data.code) { // Handle Pairing Code response
                setPairingCode(data.pairingCode || data.code);
            } else if (data.base64) { // Handle QR Code response
                setQrCode(data.base64);
            } else if (data.instance && data.instance.status === 'open') {
                setShowQrModal(false);
                toast.info(t('instance_already_connected_info'));
            } else {
                setShowQrModal(false);
                toast.info(t('instance_already_connected_info'));
            }

        } catch (err: any) {
            toast.error(err.message);
            // Don't close modal on error, let user retry
            setError(err.message);
        } finally {
            setQrLoading(false);
        }
    };

    // Effect to trigger connection when modal opens
    useEffect(() => {
        if (showQrModal && !qrCode && !pairingCode && !qrLoading) {
            if (connectionMethod === 'qrcode') {
                connectInstance();
            }
        }
    }, [showQrModal, connectionMethod]);

    const handleAction = async (action: 'logout' | 'delete') => {
        if (action === 'delete' && !confirm(t('confirm_delete_instance', { instanceName: details.instanceName }))) {
            return;
        }
        setActionLoading(action); setError(null);
        const identifier = details.instanceName;
        try {
            const response = await fetch(`/api/instance/${action}?instanceName=${encodeURIComponent(identifier)}`, {
                method: action === 'delete' ? 'DELETE' : 'POST'
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || t('failed_to_action_toast', { action: action }));
            toast.success(t('instance_action_success_toast', { action: action === 'logout' ? t('instance_logged_out_success') : t('instance_deleted_success') }));
            mutateDetails();
        } catch (err: any) { toast.error(err.message); setError(err.message); }
        finally { setActionLoading(null); }
    };

    useEffect(() => {
        if (!teamId || !process.env.NEXT_PUBLIC_PUSHER_KEY) return;
        const pusherClient = new PusherClient(process.env.NEXT_PUBLIC_PUSHER_KEY!, { cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || 'us2' });
        const channelName = `team-${teamId}`;
        const channel = pusherClient.subscribe(channelName);
        channel.bind('qr-update-needed', (data: { instance?: string }) => {
            if (showQrModal && (!data.instance || data.instance === details.instanceName)) {
                if (connectionMethod === 'qrcode') connectInstance();
            }
        });
        channel.bind('connection-status', (data: { status: string; instance?: string }) => {
            if (!data.instance || data.instance === details.instanceName) {
                mutateDetails();
                if (data.status === 'open' && showQrModal) { setShowQrModal(false); toast.success(t('connected_success_toast')); }
            }
        });
        return () => { pusherClient.unsubscribe(channelName); pusherClient.disconnect(); };
    }, [teamId, mutateDetails, showQrModal, details.instanceName, t, connectionMethod]);

    const isConnected = details.status === 'open';
    const ownerNumber = details.number || details.owner?.split('@')[0] || t('no_number_fallback');
    const displayName = details.profileName || details.instanceName;
    const avatarUrl = details.profilePictureUrl || undefined;
    const isWaba = details.integration === 'WHATSAPP-BUSINESS';

    return (
        <Card className="w-full border shadow-sm hover:shadow-md transition-all duration-200 bg-card text-card-foreground overflow-hidden group">

            <div className="flex items-center justify-between px-5 pt-5 pb-2">
                <div className="flex items-center gap-2">
                    <div className={`relative flex h-2.5 w-2.5 items-center justify-center`}>
                        {isConnected && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>}
                        <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isConnected ? 'bg-emerald-500' : (details.status === 'connecting' ? 'bg-amber-500' : 'bg-destructive')}`}></span>
                    </div>
                    <span className={`text-xs font-medium uppercase tracking-wide ${isConnected ? 'text-emerald-600 dark:text-emerald-400' : (details.status === 'connecting' ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground')}`}>
                        {isConnected ? t('online_status') : (details.status === 'connecting' ? t('connecting_status') : t('offline_status'))}
                    </span>
                </div>
                <Badge variant="outline" className={`text-[10px] font-medium border ${isWaba ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800' : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800'}`}>
                    {isWaba ? <Globe className="h-3 w-3 mr-1" /> : <Smartphone className="h-3 w-3 mr-1" />}
                    {isWaba ? t('waba_api_badge') : t('whatsapp_web_badge')}
                </Badge>
            </div>

            <CardContent className="px-5 pb-5 pt-2">
                <div className="flex items-start gap-4 mt-2">
                    <div className={`p-0.5 rounded-full border-2 ${isConnected ? 'border-emerald-500/50' : 'border-border'}`}>
                        <Avatar className="h-14 w-14">
                            <AvatarImage src={avatarUrl} alt={displayName} className="object-cover" />
                            <AvatarFallback className="text-xl font-bold bg-muted text-muted-foreground">
                                {displayName?.substring(0, 2).toUpperCase() || '??'}
                            </AvatarFallback>
                        </Avatar>
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-center h-14">
                        <h3 className="text-lg font-semibold text-foreground truncate leading-tight" title={displayName}>{displayName}</h3>
                        <div className="flex items-center text-sm text-muted-foreground mt-1">
                            <Smartphone className="h-3.5 w-3.5 mr-1.5 opacity-70" />
                            <span className="font-mono tracking-tight">{ownerNumber}</span>
                        </div>
                    </div>
                </div>
            </CardContent>

            <CardFooter className="px-4 py-3 bg-muted/30 border-t flex justify-between items-center gap-2">
                <div className="flex gap-2 w-full">
                    {!isConnected && !isWaba && (
                        <Dialog open={showQrModal} onOpenChange={(open) => {
                            setShowQrModal(open);
                            if (!open) {
                                setQrCode(null);
                                setPairingCode(null);
                                setPairingNumber('');
                                setConnectionMethod('qrcode');
                            }
                        }}>
                            <DialogTrigger asChild>
                                <Button variant="default" size="sm" onClick={() => { setShowQrModal(true); }} disabled={qrLoading || actionLoading !== null} className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white">
                                    {qrLoading ? <RefreshCw className="h-3.5 w-3.5 mr-2 animate-spin" /> : <QrCode className="h-3.5 w-3.5 mr-2" />}
                                    {t('scan_qr_btn') || "Connect"}
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-md p-0 overflow-hidden">
                                <div className="p-6 pb-2 text-center bg-background">
                                    <DialogTitle className="text-xl font-bold text-foreground text-center">{t('connect_whatsapp_title')}</DialogTitle>
                                    <p className="text-sm text-muted-foreground mt-1">{t('connect_whatsapp_desc')}</p>
                                </div>

                                <Tabs defaultValue="qrcode" value={connectionMethod} onValueChange={(v: any) => setConnectionMethod(v)} className="w-full">
                                    <TabsList className="grid w-full grid-cols-2 px-6">
                                        <TabsTrigger value="qrcode">{t('scan_qr_tab') || "QR Code"}</TabsTrigger>
                                        <TabsTrigger value="pairing">{t('pairing_code_tab') || "Phone Number"}</TabsTrigger>
                                    </TabsList>

                                    <TabsContent value="qrcode" className="mt-0">
                                        <div className="flex flex-col items-center justify-center p-8 bg-muted/30 border-t mt-4">
                                            <div className="relative bg-white p-2 rounded-lg border shadow-sm">
                                                {qrLoading && <div className="w-64 h-64 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}
                                                {qrCode && !qrLoading && <img src={qrCode} alt="QR Code" className="w-64 h-64 object-contain" />}
                                                {!qrLoading && !qrCode && (
                                                    <div className="w-64 h-64 flex flex-col items-center justify-center text-center p-4">
                                                        {error ? (
                                                            <>
                                                                <AlertTitle className="text-destructive mb-2">{t('error_qr_dialog_title')}</AlertTitle>
                                                                <p className="text-sm text-muted-foreground">{error}</p>
                                                            </>
                                                        ) : (
                                                            <p className="text-sm text-muted-foreground">{t('could_not_load_qr_code_error')}</p>
                                                        )}
                                                        <Button variant="outline" size="sm" onClick={connectInstance} className="mt-4">{t('try_again_btn')}</Button>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="mt-6 text-xs text-muted-foreground flex flex-col gap-1.5 w-full max-w-xs">
                                                <p className="flex items-center"><span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center mr-2 text-[10px] font-bold">1</span> {t('qr_instruction_1')}</p>
                                                <p className="flex items-center"><span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center mr-2 text-[10px] font-bold">2</span> {t('qr_instruction_2')}</p>
                                                <p className="flex items-center"><span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center mr-2 text-[10px] font-bold">3</span> {t('qr_instruction_3')}</p>
                                            </div>
                                        </div>
                                    </TabsContent>

                                    <TabsContent value="pairing" className="mt-0">
                                        <div className="flex flex-col p-6 bg-muted/30 border-t mt-4 space-y-4">
                                            {!pairingCode ? (
                                                <>
                                                    <div className="space-y-2">
                                                        <Label>{t('phone_number_label') || "Phone Number"}</Label>
                                                        <Input
                                                            placeholder="Example: 5511999999999"
                                                            value={pairingNumber}
                                                            onChange={(e) => setPairingNumber(e.target.value)}
                                                        />
                                                        <p className="text-xs text-muted-foreground">{t('phone_number_helper') || "Enter country code + number (only digits)."}</p>
                                                    </div>
                                                    <Button onClick={connectInstance} disabled={qrLoading || !pairingNumber} className="w-full">
                                                        {qrLoading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                                                        {t('get_pairing_code_btn') || "Get Pairing Code"}
                                                    </Button>
                                                    {error && (
                                                        <p className="text-destructive text-sm text-center bg-destructive/10 p-2 rounded">{error}</p>
                                                    )}
                                                </>
                                            ) : (
                                                <div className="flex flex-col items-center justify-center py-4">
                                                    <p className="text-sm text-muted-foreground mb-4 font-medium">{t('pairing_code_instruction') || "Enter this code on your WhatsApp:"}</p>
                                                    <div className="flex gap-2 mb-6">
                                                        {pairingCode.split('').map((char, i) => (
                                                            <div key={i} className="w-8 h-10 flex items-center justify-center text-lg font-bold border rounded bg-background shadow-sm">
                                                                {char}
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <Button variant="outline" size="sm" onClick={() => {
                                                        navigator.clipboard.writeText(pairingCode);
                                                        toast.success(t('code_copied_toast') || "Code copied!");
                                                    }}>
                                                        {t('copy_code_btn') || "Copy Code"}
                                                    </Button>
                                                    <p className="mt-6 text-xs text-muted-foreground text-center px-4">
                                                        Open WhatsApp {'>'} Settings {'>'} Linked Devices {'>'} Link a Device {'>'} Link with phone number instead
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </TabsContent>
                                </Tabs>

                            </DialogContent>
                        </Dialog>
                    )}

                    {isConnected && (
                        <Button variant="outline" size="sm" onClick={() => handleAction('logout')} disabled={actionLoading !== null} className="flex-1 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200 dark:hover:bg-amber-950/30 dark:hover:text-amber-400 dark:hover:border-amber-800 transition-colors">
                            {actionLoading === 'logout' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5 mr-2" />} {t('logout_btn')}
                        </Button>
                    )}

                    <Button variant="ghost" size="sm" onClick={() => handleAction('delete')} disabled={actionLoading !== null} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 px-3 shrink-0">
                        {actionLoading === 'delete' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </Button>
                </div>
            </CardFooter>
        </Card>
    );
}

export default function ConnectInstancePage() {
    const t = useTranslations('Settings');
    const { data: instanceList, error, isLoading, mutate } = useSWR<InstanceDetailItem[]>(
        '/api/instance/details',
        fetcher,
        { revalidateOnFocus: true }
    );
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);

    // ── Embedded Signup instances ──────────────────────────────────────────
    const { data: embeddedData, mutate: mutateEmbedded } = useSWR<{
        instances: EmbeddedInstanceData[];
        tokenBalance: number;
    }>('/api/whatsapp/instances', fetcher, { revalidateOnFocus: true });

    const embeddedInstances = embeddedData?.instances ?? [];

    async function handleDisconnect(instanceId: string) {
        const res = await fetch('/api/whatsapp/instances', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ instanceId }),
        });
        const data = await res.json();
        if (data.success) {
            toast.success('Instance disconnected');
            mutateEmbedded();
        } else {
            toast.error(data.error || 'Failed to disconnect');
        }
    }

    const APP_URL = process.env.NEXT_PUBLIC_APP_URL || '';

    if (isLoading) {
        return (
            <div className="p-4 md:p-8 space-y-8 max-w-6xl mx-auto">
                <div className="flex justify-between items-center border-b pb-6">
                    <div className="h-8 bg-muted rounded w-48 animate-pulse"></div>
                    <div className="h-10 bg-muted rounded w-32 animate-pulse"></div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map(i => (
                        <Card key={i} className="h-64 animate-pulse">
                            <CardHeader><div className="h-6 bg-muted rounded w-1/3"></div></CardHeader>
                            <CardContent className="space-y-4">
                                <div className="flex gap-4">
                                    <div className="h-12 w-12 rounded-full bg-muted"></div>
                                    <div className="space-y-2 flex-1">
                                        <div className="h-4 bg-muted rounded w-3/4"></div>
                                        <div className="h-3 bg-muted rounded w-1/2"></div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex h-[80vh] flex-col items-center justify-center p-8">
                <div className="bg-destructive/10 p-4 rounded-full mb-4">
                    <Signal className="h-8 w-8 text-destructive" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">{t('error_loading_instances_title')}</h3>
                <p className="text-muted-foreground mb-6">{t('error_loading_instances_desc')}</p>
                <Button onClick={() => window.location.reload()} variant="outline">{t('retry_connection_btn')}</Button>
            </div>
        );
    }

    const hasInstances = instanceList && instanceList.length > 0;

    return (
        <div className="p-4 md:p-8 space-y-8 max-w-6xl mx-auto">
            {/* ── Page Header ── */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-6">
                <div>
                    <h1 className="text-3xl font-bold text-foreground tracking-tight">{t('connections_title')}</h1>
                    <p className="text-muted-foreground mt-1">{t('connections_desc')}</p>
                </div>
            </div>

            {/* ════════════════════════════════════════════════════════════════
                Section 1 — Official Meta Embedded Signup (NEW)
            ════════════════════════════════════════════════════════════════ */}
            <div className="space-y-4">
                <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2 rounded-full bg-gradient-to-r from-[#1877F2]/10 to-[#42B72A]/10 border border-[#1877F2]/20 px-3 py-1">
                        <Sparkles className="h-3.5 w-3.5 text-[#1877F2]" />
                        <span className="text-xs font-semibold text-[#1877F2]">Official Meta API</span>
                    </div>
                    <h2 className="text-lg font-semibold">WhatsApp Embedded Signup</h2>
                    {embeddedData?.tokenBalance !== undefined && (
                        <span className="ml-auto text-xs text-muted-foreground">
                            Token Balance: <strong className={embeddedData.tokenBalance > 0 ? 'text-emerald-500' : 'text-red-500'}>{embeddedData.tokenBalance}</strong>
                        </span>
                    )}
                </div>
                <p className="text-sm text-muted-foreground">
                    Connect your WhatsApp Business accounts using the official Meta onboarding flow — no manual token entry required.
                </p>

                {embeddedInstances.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {embeddedInstances.map(inst => (
                            <EmbeddedInstanceCard
                                key={inst.id}
                                instance={inst}
                                webhookUrl={`${APP_URL}/api/webhook/whatsapp/${inst.id}`}
                                onDisconnect={handleDisconnect}
                            />
                        ))}
                    </div>
                )}

                <div className="max-w-xs">
                    <EmbeddedSignupButton
                        onSuccess={() => mutateEmbedded()}
                        metaAppId={process.env.NEXT_PUBLIC_META_APP_ID}
                    />
                </div>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-4">
                <div className="flex-1 border-t" />
                <span className="text-xs text-muted-foreground uppercase tracking-widest">or manual setup</span>
                <div className="flex-1 border-t" />
            </div>

            {/* ════════════════════════════════════════════════════════════════
                Section 2 — Existing Manual / WABA / Baileys Connections
            ════════════════════════════════════════════════════════════════ */}
            <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h2 className="text-lg font-semibold">Manual Connections</h2>
                        <p className="text-sm text-muted-foreground">Connect via WABA credentials or WhatsApp Web (Baileys).</p>
                    </div>
                    <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
                        <DialogTrigger asChild>
                            <Button size="lg" className="shadow-sm">
                                <Plus className="h-5 w-5 mr-2" /> {t('add_connection_btn')}
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[550px]">
                            <DialogHeader>
                                <DialogTitle className="text-xl">{t('connect_new_instance_title')}</DialogTitle>
                                <DialogDescription>
                                    {t('connect_new_instance_desc')}
                                </DialogDescription>
                            </DialogHeader>
                            <ConnectInstanceForm
                                onSuccess={() => { mutate(); setIsAddModalOpen(false); }}
                                onCancel={() => setIsAddModalOpen(false)}
                            />
                        </DialogContent>
                    </Dialog>
                </div>

                {hasInstances ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {instanceList.map((instance) => (
                            <InstanceCard key={instance.dbId} details={instance} mutateDetails={mutate} />
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-16 px-4 text-center border-2 border-dashed border-border rounded-xl bg-muted/10">
                        <div className="bg-background p-4 rounded-full shadow-sm mb-4">
                            <Zap className="h-8 w-8 text-primary" />
                        </div>
                        <h3 className="text-xl font-semibold text-foreground">{t('no_connections_yet_title')}</h3>
                        <p className="text-muted-foreground max-w-md mt-2 mb-8">
                            {t('no_connections_yet_desc')}
                        </p>
                        <Button onClick={() => setIsAddModalOpen(true)} size="lg">
                            <Plus className="h-5 w-5 mr-2" /> {t('connect_first_instance_btn')}
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}