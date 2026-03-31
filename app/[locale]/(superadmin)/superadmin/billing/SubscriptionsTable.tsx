'use client';

import { useState, useMemo, useTransition } from 'react';
import {
    Search, X, MoreHorizontal, Eye, TrendingUp, TrendingDown,
    XCircle, CheckCircle2, Clock, Ban, CreditCard, ArrowUpDown,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem,
    DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import {
    changeSubscriptionPlan, cancelSubscription, reactivateSubscription,
} from './billing-actions';
import type { SubscriptionRow } from '@/lib/db/admin-queries';

type FilterType = 'all' | 'active' | 'trialing' | 'expired' | 'canceled';

const filterLabels: Record<FilterType, string> = {
    all: 'All', active: 'Active', trialing: 'Trial', expired: 'Expired', canceled: 'Canceled'
};

function StatusBadge({ status, isCanceled }: { status: string | null; isCanceled: boolean | null }) {
    if (isCanceled) return <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-500"><Ban className="h-3 w-3" />Canceled</span>;
    if (status === 'active') return <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-500"><CheckCircle2 className="h-3 w-3" />Active</span>;
    if (status === 'trialing') return <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-xs font-medium text-cyan-500"><Clock className="h-3 w-3" />Trial</span>;
    if (status === 'past_due') return <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-xs font-medium text-orange-500"><XCircle className="h-3 w-3" />Past Due</span>;
    if (status) return <span className="inline-flex items-center gap-1 rounded-full border border-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"><XCircle className="h-3 w-3" />{status}</span>;
    return <span className="inline-flex items-center gap-1 rounded-full border border-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">No Plan</span>;
}

function fmtMoney(cents: number | null) {
    if (!cents) return '—';
    return `₹${(cents / 100).toFixed(0)}`;
}

function fmtDate(d: Date | string | null) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function matchesFilter(row: SubscriptionRow, f: FilterType) {
    if (f === 'all') return true;
    if (f === 'active') return row.subscriptionStatus === 'active' && !row.isCanceled;
    if (f === 'trialing') return row.subscriptionStatus === 'trialing';
    if (f === 'canceled') return !!row.isCanceled;
    if (f === 'expired') return !!(row.subscriptionStatus && !['active', 'trialing'].includes(row.subscriptionStatus) && !row.isCanceled);
    return true;
}

export default function SubscriptionsTable({
    subscriptions,
    plans,
}: {
    subscriptions: SubscriptionRow[];
    plans: { id: number; name: string; amount: number; interval: string }[];
}) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<FilterType>('all');
    const [viewingRow, setViewingRow] = useState<SubscriptionRow | null>(null);
    const [changingPlan, setChangingPlan] = useState<SubscriptionRow | null>(null);
    const [selectedPlanId, setSelectedPlanId] = useState('');

    const counts = useMemo(() => ({
        all: subscriptions.length,
        active: subscriptions.filter(r => matchesFilter(r, 'active')).length,
        trialing: subscriptions.filter(r => matchesFilter(r, 'trialing')).length,
        expired: subscriptions.filter(r => matchesFilter(r, 'expired')).length,
        canceled: subscriptions.filter(r => matchesFilter(r, 'canceled')).length,
    }), [subscriptions]);

    const filtered = useMemo(() => subscriptions
        .filter(r => matchesFilter(r, filter))
        .filter(r => {
            if (!search) return true;
            const q = search.toLowerCase();
            return r.teamName.toLowerCase().includes(q) ||
                (r.planName ?? '').toLowerCase().includes(q) ||
                (r.ownerEmail ?? '').toLowerCase().includes(q);
        }), [subscriptions, filter, search]);

    function doAction(fn: () => Promise<{ error?: string; success?: string }>) {
        startTransition(async () => {
            const r = await fn();
            if (r.error) toast.error(r.error);
            else { toast.success(r.success ?? 'Done'); router.refresh(); }
        });
    }

    return (
        <div className="space-y-5">
            {/* Filter tabs */}
            <div className="flex flex-wrap gap-2">
                {(Object.keys(filterLabels) as FilterType[]).map(f => (
                    <button
                        key={f}
                        onClick={() => setFilter(f)}
                        className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-all cursor-pointer ${filter === f
                                ? 'border-primary/40 bg-primary/10 text-primary'
                                : 'border-border bg-muted/30 text-muted-foreground hover:bg-muted/60'
                            }`}
                    >
                        {filterLabels[f]}
                        <span className={`rounded-full px-1.5 py-0.5 text-xs ${filter === f ? 'bg-primary/20' : 'bg-muted'}`}>
                            {counts[f]}
                        </span>
                    </button>
                ))}
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search by team, plan, or owner email…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-9 pr-9"
                />
                {search && (
                    <button className="absolute right-3 top-1/2 -translate-y-1/2" onClick={() => setSearch('')}>
                        <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                    </button>
                )}
            </div>

            {/* Table */}
            <div className="rounded-lg border border-border overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableHead>Team</TableHead>
                            <TableHead>Owner</TableHead>
                            <TableHead>Plan</TableHead>
                            <TableHead>Price</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Updated</TableHead>
                            <TableHead>Provider</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filtered.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={8} className="py-12 text-center text-muted-foreground">
                                    No subscriptions found
                                </TableCell>
                            </TableRow>
                        ) : filtered.map(row => (
                            <TableRow key={row.teamId} className={row.isCanceled ? 'opacity-60' : ''}>
                                <TableCell>
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-white text-xs font-bold shrink-0">
                                            {row.teamName[0].toUpperCase()}
                                        </div>
                                        <div>
                                            <p className="font-medium text-sm">{row.teamName}</p>
                                            <p className="text-xs text-muted-foreground">#{row.teamId}</p>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="min-w-0">
                                        <p className="text-sm truncate max-w-[130px]">{row.ownerName || '—'}</p>
                                        <p className="text-xs text-muted-foreground truncate max-w-[130px]">{row.ownerEmail || '—'}</p>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <span className="text-sm font-medium">{row.planName ?? <span className="text-muted-foreground">No Plan</span>}</span>
                                </TableCell>
                                <TableCell>
                                    <span className="text-sm font-semibold">{fmtMoney(row.planAmount)}</span>
                                    {row.planInterval && <span className="text-xs text-muted-foreground">/{row.planInterval === 'year' ? 'yr' : 'mo'}</span>}
                                </TableCell>
                                <TableCell>
                                    <StatusBadge status={row.subscriptionStatus} isCanceled={row.isCanceled} />
                                </TableCell>
                                <TableCell>
                                    <span className="text-xs text-muted-foreground">{fmtDate(row.updatedAt)}</span>
                                </TableCell>
                                <TableCell>
                                    <span className="text-xs text-muted-foreground">
                                        {row.stripeSubscriptionId ? '🔵 Stripe' : row.razorpaySubscriptionId ? '🟢 Razorpay' : '—'}
                                    </span>
                                </TableCell>
                                <TableCell className="text-right">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-8 w-8">
                                                <MoreHorizontal className="h-4 w-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-48">
                                            <DropdownMenuItem onClick={() => setViewingRow(row)}>
                                                <Eye className="mr-2 h-4 w-4 text-muted-foreground" />
                                                View Details
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => { setChangingPlan(row); setSelectedPlanId(row.planId?.toString() ?? ''); }}>
                                                <ArrowUpDown className="mr-2 h-4 w-4 text-muted-foreground" />
                                                Change Plan
                                            </DropdownMenuItem>
                                            <DropdownMenuSeparator />
                                            {row.isCanceled ? (
                                                <DropdownMenuItem
                                                    onClick={() => doAction(() => reactivateSubscription(row.teamId))}
                                                    className="text-emerald-600"
                                                >
                                                    <TrendingUp className="mr-2 h-4 w-4" /> Reactivate
                                                </DropdownMenuItem>
                                            ) : (
                                                <DropdownMenuItem
                                                    onClick={() => {
                                                        if (confirm(`Cancel subscription for "${row.teamName}"?`)) {
                                                            doAction(() => cancelSubscription(row.teamId));
                                                        }
                                                    }}
                                                    className="text-destructive focus:text-destructive"
                                                >
                                                    <XCircle className="mr-2 h-4 w-4" /> Cancel Sub
                                                </DropdownMenuItem>
                                            )}
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>

            <p className="text-xs text-muted-foreground">Showing {filtered.length} of {subscriptions.length} subscriptions</p>

            {/* ── Details Dialog ── */}
            <Dialog open={!!viewingRow} onOpenChange={o => !o && setViewingRow(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Subscription Details</DialogTitle>
                    </DialogHeader>
                    {viewingRow && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { label: 'Team', value: viewingRow.teamName },
                                    { label: 'Plan', value: viewingRow.planName ?? 'No Plan' },
                                    { label: 'Price', value: viewingRow.planAmount ? `${fmtMoney(viewingRow.planAmount)}/${viewingRow.planInterval === 'year' ? 'yr' : 'mo'}` : '—' },
                                    { label: 'Status', value: viewingRow.subscriptionStatus ?? '—' },
                                    { label: 'Owner', value: viewingRow.ownerName ?? '—' },
                                    { label: 'Email', value: viewingRow.ownerEmail ?? '—' },
                                    { label: 'Trial Ends', value: fmtDate(viewingRow.trialEndsAt) },
                                    { label: 'Last Updated', value: fmtDate(viewingRow.updatedAt) },
                                ].map(f => (
                                    <div key={f.label} className="rounded-lg border bg-muted/30 px-3 py-2">
                                        <p className="text-xs text-muted-foreground">{f.label}</p>
                                        <p className="text-sm font-medium truncate">{f.value}</p>
                                    </div>
                                ))}
                            </div>
                            {(viewingRow.stripeSubscriptionId || viewingRow.razorpaySubscriptionId) && (
                                <div className="rounded-lg border px-3 py-2 text-xs text-muted-foreground space-y-1">
                                    {viewingRow.stripeSubscriptionId && <p><span className="font-medium text-foreground">Stripe ID:</span> {viewingRow.stripeSubscriptionId}</p>}
                                    {viewingRow.razorpaySubscriptionId && <p><span className="font-medium text-foreground">Razorpay ID:</span> {viewingRow.razorpaySubscriptionId}</p>}
                                </div>
                            )}
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setViewingRow(null)}>Close</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Change Plan Dialog ── */}
            <Dialog open={!!changingPlan} onOpenChange={o => !o && setChangingPlan(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Change Plan</DialogTitle>
                        <DialogDescription>
                            Upgrade or downgrade <strong>{changingPlan?.teamName}</strong>.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-2 space-y-1.5">
                        <Label>New Plan</Label>
                        <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
                            <SelectTrigger><SelectValue placeholder="Select plan" /></SelectTrigger>
                            <SelectContent>
                                {plans.map(p => (
                                    <SelectItem key={p.id} value={p.id.toString()}>
                                        {p.name} — {fmtMoney(p.amount)}/{p.interval === 'year' ? 'yr' : 'mo'}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setChangingPlan(null)}>Cancel</Button>
                        <Button
                            disabled={isPending || !selectedPlanId}
                            onClick={() => {
                                doAction(() => changeSubscriptionPlan(changingPlan!.teamId, parseInt(selectedPlanId)));
                                setChangingPlan(null);
                            }}
                        >
                            Save Changes
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
