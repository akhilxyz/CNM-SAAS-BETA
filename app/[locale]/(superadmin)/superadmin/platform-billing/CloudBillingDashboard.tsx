'use client';

import React, { useState } from 'react';
import { 
    Card, 
    CardContent, 
    CardDescription, 
    CardHeader, 
    CardTitle 
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
    Database, 
    HardDrive, 
    Cpu, 
    Zap, 
    CheckCircle2,
    TrendingUp,
    Server,
    XCircle,
    Loader2,
    CreditCard
} from 'lucide-react';
import { type PlatformBillingData, createBillingPaymentOrder, verifyBillingPayment } from './platform-billing-actions';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';

interface CloudBillingDashboardProps {
    initialData: PlatformBillingData;
}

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

export default function CloudBillingDashboard({ initialData }: CloudBillingDashboardProps) {
    const [payingService, setPayingService] = useState<string | null>(null);

    const handlePayment = async (service: string, amount: number) => {
        setPayingService(service);
        try {
            const loaded = await loadRazorpay();
            if (!loaded) throw new Error('Failed to load Razorpay SDK');

            const order = await createBillingPaymentOrder(service, amount);

            await new Promise<void>((resolve, reject) => {
                const rzp = new (window as any).Razorpay({
                    key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
                    amount: order.amountPaise,
                    currency: order.currency,
                    order_id: order.orderId,
                    name: 'CNM Platform Billing',
                    description: `Payment for ${service.toUpperCase()} Service`,
                    theme: { color: '#4F46E5' }, // Indigo-600
                    handler: async (response: any) => {
                        try {
                            const result = await verifyBillingPayment(
                                service,
                                response.razorpay_order_id,
                                response.razorpay_payment_id,
                                response.razorpay_signature
                            );
                            if (result.success) {
                                toast.success(`Payment successful for ${service.toUpperCase()}!`);
                                resolve();
                            }
                        } catch (e: any) {
                            toast.error(e.message || 'Payment verification failed');
                            reject(e);
                        }
                    },
                    modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
                });
                rzp.open();
            });
        } catch (e: any) {
            if (e.message !== 'Payment cancelled') {
                toast.error(e.message || 'Payment initiation failed');
            }
        } finally {
            setPayingService(null);
        }
    };

    const PaymentBadge = ({ isPaid, cost, service }: { isPaid: boolean; cost: number; service: string }) => {
        if (isPaid || cost <= 0) {
            return (
                <Badge variant="outline" className="ml-2 text-emerald-500 border-emerald-500/20 bg-emerald-500/5">
                    <CheckCircle2 className="w-3 h-3 mr-1" /> Paid
                </Badge>
            );
        }
        return (
            <div className="flex items-center gap-2 ml-2">
                <Badge variant="outline" className="text-red-500 border-red-500/20 bg-red-500/5">
                    <XCircle className="w-3 h-3 mr-1" /> Unpaid
                </Badge>
                <Button 
                    size="sm" 
                    variant="outline" 
                    className="h-6 px-2 text-xs border-indigo-500/20 hover:bg-indigo-50 text-indigo-600"
                    onClick={() => handlePayment(service, cost)}
                    disabled={payingService === service}
                >
                    {payingService === service ? (
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                    ) : (
                        <CreditCard className="w-3 h-3 mr-1" />
                    )}
                    Pay Now
                </Button>
            </div>
        );
    };

    return (
        <div className="space-y-6">
            {/* KPI Overview */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card className="border-indigo-500/20 bg-gradient-to-br from-indigo-500/5 to-purple-500/5">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium">Estimated Monthly Cost</CardTitle>
                        <TrendingUp className="h-4 w-4 text-indigo-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">₹{initialData.totalEstimatedMonthly.toFixed(2)}</div>
                        <p className="text-xs text-muted-foreground mt-1">Total combined platform cost</p>
                    </CardContent>
                </Card>
                
                <Card className="border-cyan-500/20 bg-gradient-to-br from-cyan-500/5 to-blue-500/5">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium">Neon DB Status</CardTitle>
                        <Database className="h-4 w-4 text-cyan-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-2">
                            <div className="text-2xl font-bold">₹{initialData.neon.cost.toFixed(2)}</div>
                            <Badge variant="outline" className="text-emerald-500 border-emerald-500/20 bg-emerald-500/5">
                                Connected
                            </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{initialData.neon.activeBranches} Regions Active</p>
                    </CardContent>
                </Card>

                <Card className="border-blue-500/20 bg-gradient-to-br from-blue-500/5 to-indigo-500/5">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium">Storage Usage</CardTitle>
                        <HardDrive className="h-4 w-4 text-blue-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{initialData.gcs.storageUsedGb} GB</div>
                        <p className="text-xs text-muted-foreground mt-1">{initialData.gcs.bandwidthGb} GB bandwidth (out)</p>
                    </CardContent>
                </Card>

                <Card className="border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-orange-500/5">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium">Compute (GCP)</CardTitle>
                        <Cpu className="h-4 w-4 text-amber-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{initialData.gcp.activeInstances} Server</div>
                        <p className="text-xs text-muted-foreground mt-1">{initialData.gcp.instanceUptimeDays} days uptime</p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                {/* Neon DB Details */}
                <Card className="border-border/50 shadow-sm overflow-hidden">
                    <div className="h-1 bg-cyan-500" />
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle className="flex items-center gap-2">
                                <Database className="h-5 w-5 text-cyan-500" />
                                Neon Database
                            </CardTitle>
                        </div>
                        <CardDescription>PostgreSQL usage across all environments</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Compute Units</span>
                                <span className="font-medium">{initialData.neon.computeUnits} CU</span>
                            </div>
                            <Progress value={Math.min((initialData.neon.computeUnits / 10) * 100, 100)} className="h-1.5" />
                        </div>
                        <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Storage Used</span>
                                <span className="font-medium">{initialData.neon.storageUsedGb} GB</span>
                            </div>
                            <Progress value={Math.min((initialData.neon.storageUsedGb / 50) * 100, 100)} className="h-1.5 bg-cyan-100 dark:bg-cyan-900/20" />
                        </div>
                        <div className="grid grid-cols-2 gap-4 pt-2">
                            <div className="rounded-xl border bg-card p-3 shadow-none">
                                <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Regions</div>
                                <div className="text-lg font-bold">{initialData.neon.activeBranches} Active</div>
                            </div>
                            <div className="rounded-xl border bg-card p-3 shadow-none">
                                <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-1">Estimate</div>
                                <div className="flex items-center">
                                    <span className="text-lg font-bold text-cyan-600">₹{initialData.neon.cost.toFixed(2)}</span>
                                    <PaymentBadge isPaid={initialData.neon.isPaid} cost={initialData.neon.cost} service="neon" />
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Google Cloud Storage Details */}
                <Card className="border-border/50 shadow-sm overflow-hidden">
                    <div className="h-1 bg-blue-500" />
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle className="flex items-center gap-2">
                                <HardDrive className="h-5 w-5 text-blue-500" />
                                Cloud Storage
                            </CardTitle>
                        </div>
                        <CardDescription>GCS Media assets and backups</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex flex-col gap-1 rounded-xl border bg-blue-500/5 p-4">
                            <div className="text-[10px] text-blue-600 font-bold flex items-center gap-1 uppercase tracking-wider mb-1">
                                <CheckCircle2 className="h-3 w-3" /> Active Bucket
                            </div>
                            <div className="font-mono text-sm break-all font-semibold">{initialData.gcs.bucketName || 'Not configured'}</div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <div className="text-[10px] text-muted-foreground uppercase font-bold">Bandwidth Out</div>
                                <div className="text-xl font-bold">{initialData.gcs.bandwidthGb} GB</div>
                            </div>
                            <div className="space-y-1">
                                <div className="text-[10px] text-muted-foreground uppercase font-bold mb-1">Estimate</div>
                                <div className="flex items-center">
                                    <span className="text-xl font-bold text-blue-600">₹{initialData.gcs.cost.toFixed(2)}</span>
                                    <PaymentBadge isPaid={initialData.gcs.isPaid} cost={initialData.gcs.cost} service="gcs" />
                                </div>
                            </div>
                        </div>
                        <div className="pt-2">
                            <div className="flex justify-between text-xs mb-1.5 font-medium">
                                <span className="text-muted-foreground">Storage Efficiency</span>
                                <span>72%</span>
                            </div>
                            <Progress value={72} className="h-1.5 bg-blue-100 dark:bg-blue-900/20" />
                        </div>
                    </CardContent>
                </Card>
                
                {/* GCP & Hosting Details */}
                <Card className="border-border/50 shadow-sm md:col-span-2 overflow-hidden bg-gradient-to-r from-amber-500/[0.02] to-transparent">
                    <div className="h-1 bg-amber-500" />
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Server className="h-5 w-5 text-amber-500" />
                                Platform Server (Google Cloud Run)
                            </CardTitle>
                            <CardDescription>Containerized compute and environment scaling</CardDescription>
                        </div>
                        <div className="bg-amber-500/10 rounded-2xl px-4 py-2 text-right border border-amber-500/10 flex items-center gap-3">
                            <div>
                                <div className="text-xl font-black text-amber-600">₹{initialData.gcp.cost.toFixed(2)}</div>
                                <div className="text-[10px] text-amber-600 font-bold uppercase tracking-tighter">Current Month</div>
                            </div>
                            <PaymentBadge isPaid={initialData.gcp.isPaid} cost={initialData.gcp.cost} service="gcp" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-8 md:grid-cols-3">
                            <div className="space-y-3">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-muted-foreground font-bold flex items-center gap-1.5 uppercase tracking-wide"><Cpu className="h-3.5 w-3.5" /> Average CPU Usage</span>
                                    <span className="font-bold text-amber-600">{initialData.gcp.cpuUsagePercent}%</span>
                                </div>
                                <Progress value={initialData.gcp.cpuUsagePercent} className="h-2 bg-amber-100 dark:bg-amber-900/20" />
                            </div>
                            <div className="flex items-center gap-4 bg-background/50 rounded-xl p-3 border border-border/50">
                                <div className="h-10 w-10 min-w-10 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-inner">
                                    <Zap className="h-5 w-5" />
                                </div>
                                <div>
                                    <div className="text-sm font-bold">{initialData.gcp.activeInstances} Running</div>
                                    <div className="text-[10px] text-muted-foreground font-medium uppercase tracking-tight">Active Instance</div>
                                </div>
                            </div>
                            <div className="flex items-center gap-4 bg-background/50 rounded-xl p-3 border border-border/50">
                                <div className="h-10 w-10 min-w-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                                    <CheckCircle2 className="h-5 w-5" />
                                </div>
                                <div>
                                    <div className="text-sm font-bold">{initialData.gcp.instanceUptimeDays} Days</div>
                                    <div className="text-[10px] text-muted-foreground font-medium uppercase tracking-tight">Current Uptime</div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
