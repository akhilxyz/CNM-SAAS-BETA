'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { toast } from 'sonner';
import { Coins, AlertCircle, Send, ShoppingCart, Loader2, PlusCircle, User } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) {
        let err = new Error('An error occurred while fetching the data.');
        try { const data = await res.json(); if (data.error) err.message = data.error; } catch (e) { }
        throw err;
    }
    return res.json();
};

function loadRazorpay(): Promise<boolean> {
    return new Promise(resolve => {
        if (typeof window !== 'undefined' && (window as any).Razorpay) return resolve(true);
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.head.appendChild(script);
    });
}

function UsageCard({ used, limit, isLoading }: { used: number; limit: number; isLoading: boolean }) {
    const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
    return (
        <div className="grid gap-4 md:grid-cols-3">
            {[
                { label: 'Total Tokens', value: limit.toLocaleString(), color: 'text-blue-600' },
                { label: 'Used Tokens', value: used.toLocaleString(), color: 'text-orange-600' },
                { label: 'Remaining', value: Math.max(0, limit - used).toLocaleString(), color: 'text-emerald-600' },
            ].map(({ label, value, color }) => (
                <Card key={label}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">{label}</CardTitle>
                        <Coins className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {isLoading ? <div className="h-8 bg-muted rounded animate-pulse" /> : <p className={`text-2xl font-bold ${color}`}>{value}</p>}
                    </CardContent>
                </Card>
            ))}
            <Card className="md:col-span-3">
                <CardContent className="pt-4">
                    <Progress value={pct} className="h-3" />
                    <p className="text-xs text-muted-foreground mt-2">{pct.toFixed(1)}% of allocated tokens used</p>
                </CardContent>
            </Card>
        </div>
    );
}

function TokenUsageByUserTable() {
    const [page, setPage] = useState(0);
    const limit = 20;
    const { data: list, isLoading } = useSWR<Array<{ id: number; userId: number | null; userName: string | null; userEmail: string | null; tokensUsed: number; createdAt: string }>>(`/api/tokens/usage?limit=${limit}&offset=${page * limit}`, fetcher);

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <User className="h-4 w-4" /> Token usage by user
                </CardTitle>
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <div className="py-6 text-center text-muted-foreground text-sm">Loading usage...</div>
                ) : !list?.length ? (
                    <div className="py-8 text-center text-muted-foreground border border-dashed rounded-lg">
                        <p className="text-sm">No token usage recorded yet.</p>
                        <p className="text-xs mt-1">Usage will appear here when AI chat consumes tokens.</p>
                    </div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>User</TableHead>
                                <TableHead className="text-right">Tokens used</TableHead>
                                <TableHead>Date</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {list.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell className="font-medium">
                                        {row.userName || row.userEmail || '—'}
                                    </TableCell>
                                    <TableCell className="text-right">{row.tokensUsed.toLocaleString()}</TableCell>
                                    <TableCell className="text-muted-foreground text-sm">
                                        {new Date(row.createdAt).toLocaleString()}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
                {/* Pagination Controls */}
                <div className="flex items-center justify-between py-4">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => Math.max(0, p - 1))}
                        disabled={page === 0 || isLoading}
                    >
                        Previous
                    </Button>
                    <span className="text-sm text-muted-foreground">
                        Page {page + 1}
                    </span>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => p + 1)}
                        disabled={!list || list.length < limit || isLoading}
                    >
                        Next
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}

function WhatsAppTokenUsageTable() {
    const [page, setPage] = useState(0);
    const limit = 20;
    const { data: list, isLoading } = useSWR<Array<{
        id: string;
        tokensUsed: number;
        messageType: string | null;
        toNumber: string | null;
        adminNote: string | null;
        createdAt: string;
    }>>(`/api/whatsapp-tokens/usage?limit=${limit}&offset=${page * limit}`, fetcher);

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Coins className="h-4 w-4" /> WhatsApp token usage
                </CardTitle>
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <div className="py-6 text-center text-muted-foreground text-sm">Loading WhatsApp token usage...</div>
                ) : !list?.length ? (
                    <div className="py-8 text-center text-muted-foreground border border-dashed rounded-lg">
                        <p className="text-sm">No WhatsApp token usage recorded yet.</p>
                    </div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Type</TableHead>
                                <TableHead>To</TableHead>
                                <TableHead className="text-right">Tokens</TableHead>
                                <TableHead>Date</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {list.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell className="font-medium capitalize">
                                        {row.messageType?.replace(/_/g, ' ') || '—'}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground text-sm">
                                        {row.toNumber || '—'}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        {row.tokensUsed > 0 ? `-${row.tokensUsed}` : `${row.tokensUsed}`}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground text-sm">
                                        {new Date(row.createdAt).toLocaleString()}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
                {/* Pagination Controls */}
                <div className="flex items-center justify-between py-4">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => Math.max(0, p - 1))}
                        disabled={page === 0 || isLoading}
                    >
                        Previous
                    </Button>
                    <span className="text-sm text-muted-foreground">
                        Page {page + 1}
                    </span>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(p => p + 1)}
                        disabled={!list || list.length < limit || isLoading}
                    >
                        Next
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}

function TokenRequestSection() {
    const [form, setForm] = useState({ requestedTokens: '', reason: '', contactNumber: '' });
    const [submitting, setSubmitting] = useState(false);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const res = await fetch('/api/tokens/request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    requestedTokens: Number(form.requestedTokens),
                    reason: form.reason,
                    contactNumber: form.contactNumber || undefined,
                }),
            });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            toast.success('Request submitted! Admin will review it shortly.');
            setForm({ requestedTokens: '', reason: '', contactNumber: '' });
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Card className="border-blue-200 dark:border-blue-800">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <Send className="h-4 w-4 text-blue-500" /> Request Extra Tokens (Free)
                </CardTitle>
                <CardDescription>Submit a request to admin. If approved, tokens will be added at no cost.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={submit} className="space-y-4 max-w-sm">
                    <div className="space-y-1">
                        <Label>Additional Tokens</Label>
                        <Input
                            type="number" min="1"
                            value={form.requestedTokens}
                            onChange={e => setForm(f => ({ ...f, requestedTokens: e.target.value }))}
                            placeholder="e.g. 10000"
                            required
                        />
                    </div>
                    <div className="space-y-1">
                        <Label>Contact number (optional)</Label>
                        <Input
                            type="tel"
                            value={form.contactNumber}
                            onChange={e => setForm(f => ({ ...f, contactNumber: e.target.value }))}
                            placeholder="e.g. +91 98765 43210"
                        />
                    </div>
                    <div className="space-y-1">
                        <Label>Reason (optional)</Label>
                        <Textarea
                            value={form.reason}
                            onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                            placeholder="Briefly explain why you need more tokens..."
                            rows={3}
                        />
                    </div>
                    <Button type="submit" disabled={submitting}>
                        {submitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />} Submit Request
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}

function BuyTokensSection() {
    const { data: plans, isLoading } = useSWR('/api/tokens/plans', fetcher);
    const [buying, setBuying] = useState<number | null>(null);

    const buyPlan = async (plan: any) => {
        setBuying(plan.id);
        try {
            const loaded = await loadRazorpay();
            if (!loaded) throw new Error('Failed to load Razorpay SDK');

            const res = await fetch('/api/tokens/purchase', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ planId: plan.id }),
            });
            const order = await res.json();
            if (!res.ok) throw new Error(order.error);

            await new Promise<void>((resolve, reject) => {
                const rzp = new (window as any).Razorpay({
                    key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
                    amount: order.amount,
                    currency: order.currency,
                    order_id: order.orderId,
                    name: 'Add-On Tokens',
                    description: `${plan.planName} — ${plan.tokens.toLocaleString()} Tokens`,
                    theme: { color: '#10B981' },
                    handler: async (response: any) => {
                        try {
                            const vRes = await fetch('/api/tokens/verify', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    razorpayOrderId: response.razorpay_order_id,
                                    razorpayPaymentId: response.razorpay_payment_id,
                                    razorpaySignature: response.razorpay_signature,
                                    purchaseId: order.purchaseId,
                                }),
                            });
                            const vData = await vRes.json();
                            if (!vRes.ok) throw new Error(vData.error);
                            toast.success(`✅ Payment successful! ${vData.addedTokens.toLocaleString()} tokens added.`);
                            resolve();
                        } catch (e: any) {
                            toast.error(e.message);
                            reject(e);
                        }
                    },
                    modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
                });
                rzp.open();
            });
        } catch (e: any) {
            if (e.message !== 'Payment cancelled') toast.error(e.message);
        } finally {
            setBuying(null);
        }
    };

    if (isLoading || !plans || plans.length === 0) return null;

    return (
        <Card className="border-emerald-200 dark:border-emerald-800">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <ShoppingCart className="h-4 w-4 text-emerald-500" /> Buy Extra Tokens
                </CardTitle>
                <CardDescription>Instantly increase your token limit with a one-time payment.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {plans.map((plan: any) => (
                        <div key={plan.id} className="border rounded-xl p-4 flex flex-col gap-3 bg-muted/20 hover:border-emerald-400 transition-colors">
                            <div>
                                <p className="font-semibold text-base">{plan.planName}</p>
                                <p className="text-sm text-muted-foreground mt-0.5">{plan.tokens.toLocaleString()} tokens</p>
                            </div>
                            <p className="text-2xl font-bold text-emerald-600">₹{(plan.price / 100).toFixed(0)}</p>
                            <Button
                                size="sm" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                                disabled={buying === plan.id}
                                onClick={() => buyPlan(plan)}
                            >
                                {buying === plan.id ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                                Buy Now
                            </Button>
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}

export default function TokensPage() {
    const { data: teamData, error, isLoading } = useSWR('/api/team', fetcher);

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center text-red-500">
                <AlertCircle className="w-12 h-12 mb-4" />
                <h2 className="text-xl font-semibold mb-2">Failed to load tokens</h2>
                <p className="text-sm">{error.message || 'Ensure you are on a paid plan with tokens enabled.'}</p>
            </div>
        );
    }

    const used = teamData ? parseFloat(teamData.tokenUsed || '0') : 0;
    const limit = teamData ? teamData.totalTokens || 0 : 0;

    return (
        <div className="flex-1 space-y-6 p-4 md:p-8 pt-6">
            <div className="flex items-center justify-between">
                <h2 className="text-3xl font-bold tracking-tight">Tokens</h2>
                <Dialog>
                    <DialogTrigger asChild>
                        <Button size="sm" className="gap-2">
                            <PlusCircle className="h-4 w-4" /> Get more tokens
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>Request or buy tokens</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-6 pt-2">
                            <TokenRequestSection />
                            <BuyTokensSection />
                        </div>
                    </DialogContent>
                </Dialog>
            </div>

            {/* Usage */}
            <UsageCard used={used} limit={limit} isLoading={isLoading} />

            {/* AI token usage by user */}
            <TokenUsageByUserTable />

            {/* WhatsApp token usage (embedded signup & automation) */}
            <WhatsAppTokenUsageTable />
        </div>
    );
}
