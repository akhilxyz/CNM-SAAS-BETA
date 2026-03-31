'use client';

import { useState, useTransition } from 'react';
import {
    Smartphone, Wifi, WifiOff, Globe, Coins, Copy, RefreshCw,
    ExternalLink, Trash2, MoreVertical, CheckCircle2, Info, Loader2,
} from 'lucide-react';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem,
    DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

export type EmbeddedInstanceData = {
    id: string;
    teamId: number;
    businessName: string | null;
    phoneNumber: string | null;
    displayPhoneNumber: string | null;
    phoneNumberId: string;
    wabaId: string | null;
    businessManagerId: string | null;
    connectionType: string;
    coexistenceStatus: string | null;
    instanceStatus: string;
    tokenBalance: number;
    createdAt: Date;
};

interface Props {
    instance: EmbeddedInstanceData;
    webhookUrl: string;
    onDisconnect: (id: string) => void;
}

export default function EmbeddedInstanceCard({ instance, webhookUrl, onDisconnect }: Props) {
    const [showDetails, setShowDetails] = useState(false);
    const [showVerifyDialog, setShowVerifyDialog] = useState(false);
    const [verifyStep, setVerifyStep] = useState<'idle' | 'otp_sent'>('idle');
    const [otpValue, setOtpValue] = useState('');
    const [isVerifying, setVerifying] = useState(false);
    const [isPending, startTransition] = useTransition();

    async function handleRequestOtp() {
        setVerifying(true);
        try {
            const res = await fetch('/api/whatsapp/embedded-signup/request-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ instanceId: instance.id })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to request OTP');
            setVerifyStep('otp_sent');
            toast.success('OTP sent successfully!');
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setVerifying(false);
        }
    }

    async function handleVerifyOtp() {
        if (!otpValue || otpValue.length !== 6) {
            toast.error('Please enter a valid 6-digit OTP');
            return;
        }
        setVerifying(true);
        try {
            const res = await fetch('/api/whatsapp/embedded-signup/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ instanceId: instance.id, pin: otpValue })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to verify OTP');
            toast.success('Phone number verified successfully!');
            setShowVerifyDialog(false);
            setVerifyStep('idle');
            setOtpValue('');
            window.location.reload();
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setVerifying(false);
        }
    }

    const isActive = instance.instanceStatus === 'active';
    const displayName = instance.businessName || instance.displayPhoneNumber || 'WhatsApp Business';
    const phone = instance.displayPhoneNumber || instance.phoneNumber || '—';

    function copy(text: string, label: string) {
        navigator.clipboard.writeText(text);
        toast.success(`${label} copied!`);
    }

    return (
        <>
            <Card className="w-full border shadow-sm hover:shadow-md transition-all duration-200 bg-card overflow-hidden group">
                {/* Status bar */}
                <div className="flex items-center justify-between px-5 pt-5 pb-2">
                    <div className="flex items-center gap-2">
                        <div className="relative flex h-2.5 w-2.5">
                            {isActive && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />}
                            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isActive ? 'bg-emerald-500' : 'bg-muted-foreground'}`} />
                        </div>
                        <span className={`text-xs font-medium uppercase tracking-wide ${isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}>
                            {isActive ? 'Connected' : 'Inactive'}
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] font-medium bg-[#1877F2]/10 text-[#1877F2] border-[#1877F2]/30">
                            <Globe className="h-3 w-3 mr-1" />
                            Embedded Signup
                        </Badge>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-7 w-7">
                                    <MoreVertical className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuItem onClick={() => setShowDetails(true)}>
                                    <Info className="mr-2 h-4 w-4" />
                                    View Details
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setShowVerifyDialog(true)}>
                                    <CheckCircle2 className="mr-2 h-4 w-4" />
                                    Verify Phone Number (OTP)
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => copy(webhookUrl, 'Webhook URL')}>
                                    <ExternalLink className="mr-2 h-4 w-4" />
                                    Copy Webhook URL
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    className="text-destructive focus:text-destructive"
                                    onClick={() => {
                                        if (confirm(`Disconnect "${displayName}"? This cannot be undone.`)) {
                                            onDisconnect(instance.id);
                                        }
                                    }}
                                >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Disconnect
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>

                <CardContent className="px-5 pb-4 pt-2">
                    <div className="flex items-start gap-4 mt-2">
                        {/* Icon */}
                        <div className={`p-0.5 rounded-full border-2 ${isActive ? 'border-[#1877F2]/40' : 'border-border'}`}>
                            <div className="h-14 w-14 rounded-full bg-gradient-to-br from-[#1877F2] to-[#42B72A] flex items-center justify-center text-white text-xl font-bold">
                                {(displayName[0] || 'W').toUpperCase()}
                            </div>
                        </div>

                        <div className="flex-1 min-w-0">
                            <h3 className="text-lg font-semibold truncate" title={displayName}>{displayName}</h3>
                            <div className="flex items-center gap-1 text-sm text-muted-foreground mt-0.5">
                                <Smartphone className="h-3.5 w-3.5 opacity-70" />
                                <span className="font-mono">{phone}</span>
                            </div>
                            {/* Token balance */}
                            <div className={`flex items-center gap-1.5 mt-2 text-xs font-medium rounded-full w-fit px-2 py-0.5 ${instance.tokenBalance > 0
                                ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                                : 'bg-red-500/10 text-red-600 border border-red-500/20'
                                }`}>
                                <Coins className="h-3 w-3" />
                                {instance.tokenBalance} token{instance.tokenBalance !== 1 ? 's' : ''} remaining
                            </div>
                        </div>
                    </div>

                    {/* Coexistence status */}
                    {instance.coexistenceStatus && instance.coexistenceStatus !== 'unknown' && (
                        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Coexistence: <span className="font-medium capitalize">{instance.coexistenceStatus}</span>
                        </div>
                    )}
                </CardContent>

                <CardFooter className="px-4 py-3 bg-muted/30 border-t">
                    <div className="flex gap-2 w-full text-xs text-muted-foreground">
                        {instance.wabaId && (
                            <button
                                onClick={() => copy(instance.wabaId!, 'WABA ID')}
                                className="flex items-center gap-1 hover:text-foreground transition-colors cursor-pointer"
                                title="Copy WABA ID"
                            >
                                <Copy className="h-3 w-3" />
                                WABA: {instance.wabaId.slice(-8)}
                            </button>
                        )}
                        <span className="ml-auto capitalize">{instance.connectionType}</span>
                    </div>
                </CardFooter>
            </Card>

            {/* Details Dialog */}
            <Dialog open={showDetails} onOpenChange={setShowDetails}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Instance Details</DialogTitle>
                        <DialogDescription>WhatsApp Embedded Signup Instance</DialogDescription>
                    </DialogHeader>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                        {[
                            { label: 'Business Name', value: instance.businessName ?? '—' },
                            { label: 'Phone Number', value: phone },
                            { label: 'Phone Number ID', value: instance.phoneNumberId },
                            { label: 'WABA ID', value: instance.wabaId ?? '—' },
                            { label: 'Business Manager ID', value: instance.businessManagerId ?? '—' },
                            { label: 'Connection Type', value: instance.connectionType },
                            { label: 'Coexistence', value: instance.coexistenceStatus ?? 'unknown' },
                            { label: 'Token Balance', value: `${instance.tokenBalance} tokens` },
                        ].map(f => (
                            <div key={f.label} className="rounded-lg border bg-muted/30 px-3 py-2">
                                <p className="text-xs text-muted-foreground">{f.label}</p>
                                <p className="font-medium break-all text-xs mt-0.5">{f.value}</p>
                            </div>
                        ))}
                        <div className="col-span-2 rounded-lg border bg-muted/30 px-3 py-2">
                            <p className="text-xs text-muted-foreground">Webhook URL</p>
                            <div className="flex items-center gap-2 mt-0.5">
                                <p className="font-mono text-xs break-all flex-1">{webhookUrl}</p>
                                <button onClick={() => copy(webhookUrl, 'Webhook URL')}>
                                    <Copy className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                                </button>
                            </div>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Verify OTP Dialog */}
            <Dialog open={showVerifyDialog} onOpenChange={(open) => {
                if (!open && isVerifying) return; // Prevent closing while verifying
                setShowVerifyDialog(open);
                if (!open) {
                    setVerifyStep('idle');
                    setOtpValue('');
                }
            }}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Verify Phone Number</DialogTitle>
                        <DialogDescription>
                            If this number is stuck in "Pending" status in Meta Business Manager, request an OTP to complete registration.
                        </DialogDescription>
                    </DialogHeader>

                    {verifyStep === 'idle' ? (
                        <div className="py-4 space-y-4">
                            <p className="text-sm text-muted-foreground text-center">
                                This will send an SMS to <strong>{phone}</strong> containing a 6-digit verification code.
                            </p>
                            <Button
                                onClick={handleRequestOtp}
                                disabled={isVerifying}
                                className="w-full bg-[#1877F2] hover:bg-[#1877F2]/90 text-white"
                            >
                                {isVerifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Request OTP via SMS
                            </Button>
                        </div>
                    ) : (
                        <div className="py-4 space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="otpValue">Enter 6-Digit OTP</Label>
                                <Input
                                    id="otpValue"
                                    value={otpValue}
                                    onChange={e => setOtpValue(e.target.value)}
                                    placeholder="123456"
                                    maxLength={6}
                                    className="text-center tracking-widest font-mono text-lg"
                                />
                                <p className="text-xs text-muted-foreground mt-1 text-center">
                                    We sent an SMS with a code to <strong>{phone}</strong>.
                                </p>
                            </div>
                            <Button
                                onClick={handleVerifyOtp}
                                disabled={isVerifying || otpValue.length !== 6}
                                className="w-full bg-[#1877F2] hover:bg-[#1877F2]/90 text-white"
                            >
                                {isVerifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Verify & Register
                            </Button>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
