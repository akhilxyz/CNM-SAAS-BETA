'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { ShieldCheck, ShieldAlert, Loader2, Copy, CheckCircle2 } from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import Image from 'next/image';

interface TwoFactorData {
    twoFactorEnabled: boolean;
}

export default function TwoFactorSection({ initialData }: { initialData: TwoFactorData }) {
    const [isEnabled, setIsEnabled] = useState(initialData.twoFactorEnabled);
    const [loading, setLoading] = useState(false);

    // Enable flow state
    const [showSetupModal, setShowSetupModal] = useState(false);
    const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
    const [secretKey, setSecretKey] = useState('');
    const [otpDigit, setOtpDigit] = useState('');
    const [copied, setCopied] = useState(false);

    // Disable flow state
    const [showDisableModal, setShowDisableModal] = useState(false);
    const [passwordConfirm, setPasswordConfirm] = useState('');

    async function handleStartEnable() {
        setLoading(true);
        try {
            const res = await fetch('/api/superadmin/2fa/enable', {
                method: 'POST',
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to initialize 2FA');

            setQrCodeDataUrl(data.qrCodeDataUrl);
            setSecretKey(data.secret);
            setOtpDigit('');
            setShowSetupModal(true);
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleVerifyEnable() {
        if (!otpDigit) {
            toast.error('Please enter the 6-digit code');
            return;
        }

        setLoading(true);
        try {
            const res = await fetch('/api/superadmin/2fa/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ secret: secretKey, otp: otpDigit }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to verify OTP');

            toast.success('Two-factor authentication enabled successfully.');
            setIsEnabled(true);
            setShowSetupModal(false);
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleDisable() {
        if (!passwordConfirm) {
            toast.error('Please enter your password');
            return;
        }

        setLoading(true);
        try {
            const res = await fetch('/api/superadmin/2fa/disable', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password: passwordConfirm }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to disable 2FA');

            toast.success('Two-factor authentication disabled.');
            setIsEnabled(false);
            setShowDisableModal(false);
            setPasswordConfirm('');
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    }

    function copySecret() {
        navigator.clipboard.writeText(secretKey);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast.success('Secret key copied to clipboard');
    }

    return (
        <Card className={isEnabled ? 'border-emerald-500/50' : ''}>
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            {isEnabled ? (
                                <ShieldCheck className="h-5 w-5 text-emerald-500" />
                            ) : (
                                <ShieldAlert className="h-5 w-5 text-amber-500" />
                            )}
                            Two-Factor Authentication
                        </CardTitle>
                        <CardDescription className="mt-1">
                            Add an extra layer of security to your admin account.
                        </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                        <span
                            className={`text-xs font-semibold px-2 py-1 rounded-full ${isEnabled ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'
                                }`}
                        >
                            {isEnabled ? 'Enabled' : 'Disabled'}
                        </span>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                {isEnabled ? (
                    <div className="space-y-4">
                        <p className="text-sm text-muted-foreground leading-relaxed">
                            Two-factor authentication is currently enforcing an extra step during login. You will need
                            your authenticator app to generate a time-based code every time you sign in.
                        </p>
                        <Button variant="destructive" onClick={() => setShowDisableModal(true)} disabled={loading}>
                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            Disable 2FA
                        </Button>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <p className="text-sm text-muted-foreground leading-relaxed">
                            When 2FA is enabled, you will be required to enter a secure, time-based code generated by
                            your authenticator app (like Google Authenticator or Authy) when logging in.
                        </p>
                        <Button
                            onClick={handleStartEnable}
                            disabled={loading}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            Enable 2FA
                        </Button>
                    </div>
                )}

                {/* SETUP MODAL */}
                <Dialog open={showSetupModal} onOpenChange={setShowSetupModal}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>Set up Two-Factor Authentication</DialogTitle>
                            <DialogDescription>
                                Scan the QR code with your authenticator app to link your account.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="flex flex-col items-center justify-center space-y-6 py-4">
                            {qrCodeDataUrl ? (
                                <div className="p-4 bg-white rounded-xl shadow-sm border">
                                    <Image src={qrCodeDataUrl} alt="QR Code" width={200} height={200} className="rounded" />
                                </div>
                            ) : (
                                <div className="h-[200px] w-[200px] flex items-center justify-center border rounded bg-muted animate-pulse" />
                            )}

                            <div className="w-full space-y-2 text-center">
                                <p className="text-sm text-muted-foreground">Can&apos;t scan the QR code?</p>
                                <div className="flex items-center justify-center gap-2">
                                    <code className="px-3 py-1.5 bg-muted rounded font-mono text-sm tracking-widest text-primary font-semibold select-all">
                                        {secretKey}
                                    </code>
                                    <Button variant="outline" size="icon" onClick={copySecret} className="h-8 w-8">
                                        {copied ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                                    </Button>
                                </div>
                            </div>

                            <div className="w-full space-y-3 pt-4 border-t">
                                <Label htmlFor="otp">Verify connection</Label>
                                <p className="text-xs text-muted-foreground">
                                    Enter the 6-digit code from your app to confirm setup.
                                </p>
                                <Input
                                    id="otp"
                                    maxLength={6}
                                    placeholder="000000"
                                    className="text-center tracking-widest text-lg font-mono"
                                    value={otpDigit}
                                    onChange={(e) => setOtpDigit(e.target.value.replace(/\D/g, ''))}
                                />
                            </div>
                        </div>
                        <DialogFooter className="sm:justify-between">
                            <Button type="button" variant="ghost" onClick={() => setShowSetupModal(false)}>
                                Cancel
                            </Button>
                            <Button type="button" onClick={handleVerifyEnable} disabled={loading || otpDigit.length !== 6}>
                                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                Verify & Activate
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* DISABLE MODAL */}
                <Dialog open={showDisableModal} onOpenChange={setShowDisableModal}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="text-red-500">Disable Two-Factor Authentication</DialogTitle>
                            <DialogDescription>
                                This will significantly reduce the security of your account. Please enter your password
                                to confirm this action.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label htmlFor="passwordConfirm">Current Password</Label>
                                <Input
                                    id="passwordConfirm"
                                    type="password"
                                    value={passwordConfirm}
                                    onChange={(e) => setPasswordConfirm(e.target.value)}
                                    placeholder="Enter your admin password"
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button variant="ghost" onClick={() => setShowDisableModal(false)}>
                                Cancel
                            </Button>
                            <Button variant="destructive" onClick={handleDisable} disabled={loading || !passwordConfirm}>
                                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                Confirm Disable
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </CardContent>
        </Card>
    );
}
