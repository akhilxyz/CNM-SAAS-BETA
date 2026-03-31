'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { toast } from 'sonner';
import { Send, ShoppingCart, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const fetcher = (url: string) => fetch(url).then(r => r.json());

declare const Razorpay: any;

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

export function StorageRequestSection() {
    const [form, setForm] = useState({ requestedStorageMb: '', reason: '' });
    const [submitting, setSubmitting] = useState(false);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const res = await fetch('/api/storage/request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ requestedStorageMb: Number(form.requestedStorageMb), reason: form.reason }),
            });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            toast.success('Request submitted! Admin will review it shortly.');
            setForm({ requestedStorageMb: '', reason: '' });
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
                    <Send className="h-4 w-4 text-blue-500" /> Request Extra Storage (Free)
                </CardTitle>
                <CardDescription>Submit a request to admin. If approved, storage will be added to your limit at no cost.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={submit} className="space-y-4 max-w-sm">
                    <div className="space-y-1">
                        <Label>Additional Storage (MB)</Label>
                        <Input
                            type="number" min="1"
                            value={form.requestedStorageMb}
                            onChange={e => setForm(f => ({ ...f, requestedStorageMb: e.target.value }))}
                            placeholder="e.g. 500"
                            required
                        />
                    </div>
                    <div className="space-y-1">
                        <Label>Reason (optional)</Label>
                        <Textarea
                            value={form.reason}
                            onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                            placeholder="Briefly explain why you need more storage..."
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

export function BuyStorageSection() {
    const { data: plans, isLoading } = useSWR('/api/storage/plans', fetcher);
    const [buying, setBuying] = useState<number | null>(null);

    const buyPlan = async (plan: any) => {
        setBuying(plan.id);
        try {
            const loaded = await loadRazorpay();
            if (!loaded) throw new Error('Failed to load Razorpay SDK');

            const res = await fetch('/api/storage/purchase', {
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
                    name: 'Add-On Storage',
                    description: `${plan.planName} — ${plan.storageMb} MB`,
                    theme: { color: '#3B82F6' },
                    handler: async (response: any) => {
                        try {
                            const vRes = await fetch('/api/storage/verify', {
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
                            toast.success(`✅ Payment successful! ${vData.addedStorageMb} MB added to your storage.`);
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

    if (isLoading) return null;
    if (!plans || plans.length === 0) return null;

    return (
        <Card className="border-emerald-200 dark:border-emerald-800">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <ShoppingCart className="h-4 w-4 text-emerald-500" /> Buy Extra Storage
                </CardTitle>
                <CardDescription>Instantly upgrade your storage with a one-time payment via Razorpay.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {plans.map((plan: any) => (
                        <div key={plan.id} className="border rounded-xl p-4 flex flex-col gap-3 bg-muted/20 hover:border-emerald-400 transition-colors">
                            <div>
                                <p className="font-semibold text-base">{plan.planName}</p>
                                <p className="text-sm text-muted-foreground mt-0.5">{plan.storageMb} MB storage</p>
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
