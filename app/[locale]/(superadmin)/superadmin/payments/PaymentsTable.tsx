'use client';

import { useState, useMemo, useTransition } from 'react';
import {
    Search, X, MoreHorizontal, CheckCircle2, XCircle, Phone,
    MessageSquare, Clock, Check, Ban, Trash2, Eye, ExternalLink,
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
import { approveOfflinePayment, declineOfflinePayment, deleteOfflinePayment } from './payment-actions';

type FilterType = 'all' | 'pending' | 'approved' | 'declined';

const filterLabels: Record<FilterType, string> = {
    all: 'All', pending: 'Pending', approved: 'Approved', declined: 'Declined',
};

function StatusBadge({ status }: { status: string }) {
    if (status === 'approved')
        return <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-500"><Check className="h-3 w-3" />Approved</span>;
    if (status === 'declined')
        return <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-red-500"><Ban className="h-3 w-3" />Declined</span>;
    return <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-500"><Clock className="h-3 w-3" />Pending</span>;
}

function fmtDate(d: Date | string) {
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export type OfflinePaymentRow = {
    id: string;
    teamId: number;
    teamName: string | null;
    ownerEmail: string | null;
    name: string;
    phoneNumber: string;
    planName: string;
    status: string;
    createdAt: Date;
    updatedAt: Date;
};

export default function PaymentsTable({
    payments,
    plans,
}: {
    payments: OfflinePaymentRow[];
    plans: { id: number; name: string }[];
}) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<FilterType>('pending');
    const [viewingRow, setViewingRow] = useState<OfflinePaymentRow | null>(null);
    const [approvingRow, setApprovingRow] = useState<OfflinePaymentRow | null>(null);
    const [selectedPlanId, setSelectedPlanId] = useState('');

    const counts = useMemo(() => ({
        all: payments.length,
        pending: payments.filter(p => p.status === 'pending').length,
        approved: payments.filter(p => p.status === 'approved').length,
        declined: payments.filter(p => p.status === 'declined').length,
    }), [payments]);

    const filtered = useMemo(() => payments
        .filter(p => filter === 'all' || p.status === filter)
        .filter(p => {
            if (!search) return true;
            const q = search.toLowerCase();
            return p.name.toLowerCase().includes(q) ||
                p.phoneNumber.includes(q) ||
                p.planName.toLowerCase().includes(q) ||
                (p.teamName ?? '').toLowerCase().includes(q) ||
                (p.ownerEmail ?? '').toLowerCase().includes(q);
        }), [payments, filter, search]);

    function doAction(fn: () => Promise<{ error?: string; success?: string }>) {
        startTransition(async () => {
            const r = await fn();
            if (r.error) toast.error(r.error);
            else { toast.success(r.success ?? 'Done'); router.refresh(); }
        });
    }

    // Pre-select plan matching the requested plan name when approve dialog opens
    function openApprove(row: OfflinePaymentRow) {
        setApprovingRow(row);
        const match = plans.find(p => p.name.toLowerCase() === row.planName.toLowerCase());
        setSelectedPlanId(match ? match.id.toString() : '');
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
                            ? f === 'pending'
                                ? 'border-amber-500/40 bg-amber-500/10 text-amber-600'
                                : 'border-primary/40 bg-primary/10 text-primary'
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
                    placeholder="Search by name, phone, plan, or team…"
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
                            <TableHead>Customer</TableHead>
                            <TableHead>Phone</TableHead>
                            <TableHead>Team</TableHead>
                            <TableHead>Requested Plan</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Requested At</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filtered.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} className="py-14 text-center">
                                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                                        <CheckCircle2 className="h-8 w-8 opacity-30" />
                                        <p className="text-sm">No {filter !== 'all' ? filter : ''} payment requests</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : filtered.map(row => (
                            <TableRow key={row.id} className={row.status === 'pending' ? 'bg-amber-500/5' : ''}>
                                <TableCell>
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white text-sm font-bold shrink-0">
                                            {row.name[0].toUpperCase()}
                                        </div>
                                        <div>
                                            <p className="font-semibold text-sm">{row.name}</p>
                                            {row.ownerEmail && (
                                                <p className="text-xs text-muted-foreground">{row.ownerEmail}</p>
                                            )}
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <a
                                        href={`tel:${row.phoneNumber}`}
                                        className="flex items-center gap-1 text-sm text-primary hover:underline"
                                    >
                                        <Phone className="h-3 w-3" />
                                        {row.phoneNumber}
                                    </a>
                                </TableCell>
                                <TableCell>
                                    <div>
                                        <p className="text-sm font-medium">{row.teamName ?? '—'}</p>
                                        <p className="text-xs text-muted-foreground">#{row.teamId}</p>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-xs font-medium">
                                        {row.planName}
                                    </span>
                                </TableCell>
                                <TableCell>
                                    <StatusBadge status={row.status} />
                                </TableCell>
                                <TableCell>
                                    <span className="text-xs text-muted-foreground">{fmtDate(row.createdAt)}</span>
                                </TableCell>
                                <TableCell className="text-right">
                                    <div className="flex items-center justify-end gap-1">
                                        {row.status === 'pending' && (
                                            <>
                                                <Button
                                                    size="sm"
                                                    className="h-7 gap-1 bg-emerald-500 hover:bg-emerald-600 text-white text-xs"
                                                    disabled={isPending}
                                                    onClick={() => openApprove(row)}
                                                >
                                                    <Check className="h-3 w-3" /> Approve
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-7 gap-1 text-red-500 border-red-500/30 hover:bg-red-500/10 text-xs"
                                                    disabled={isPending}
                                                    onClick={() => {
                                                        if (confirm(`Decline payment request from "${row.name}"?`)) {
                                                            doAction(() => declineOfflinePayment(row.id));
                                                        }
                                                    }}
                                                >
                                                    <XCircle className="h-3 w-3" /> Decline
                                                </Button>
                                            </>
                                        )}
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-7 w-7">
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" className="w-48">
                                                <DropdownMenuItem onClick={() => setViewingRow(row)}>
                                                    <Eye className="mr-2 h-4 w-4 text-muted-foreground" />
                                                    View Details
                                                </DropdownMenuItem>
                                                <DropdownMenuItem asChild>
                                                    <a
                                                        href={`https://wa.me/${row.phoneNumber.replace(/\D/g, '')}?text=Hello ${encodeURIComponent(row.name)}, regarding your payment request for the ${encodeURIComponent(row.planName)} plan...`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                    >
                                                        <MessageSquare className="mr-2 h-4 w-4 text-green-500" />
                                                        Contact on WhatsApp
                                                    </a>
                                                </DropdownMenuItem>
                                                <DropdownMenuItem asChild>
                                                    <a href={`tel:${row.phoneNumber}`}>
                                                        <Phone className="mr-2 h-4 w-4 text-muted-foreground" />
                                                        Call Customer
                                                    </a>
                                                </DropdownMenuItem>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem
                                                    className="text-destructive focus:text-destructive"
                                                    onClick={() => {
                                                        if (confirm('Delete this payment record?')) {
                                                            doAction(() => deleteOfflinePayment(row.id));
                                                        }
                                                    }}
                                                >
                                                    <Trash2 className="mr-2 h-4 w-4" />
                                                    Delete Record
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>

            <p className="text-xs text-muted-foreground">Showing {filtered.length} of {payments.length} requests</p>

            {/* ── View Details Dialog ── */}
            <Dialog open={!!viewingRow} onOpenChange={o => !o && setViewingRow(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Payment Request Details</DialogTitle>
                    </DialogHeader>
                    {viewingRow && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { label: 'Customer Name', value: viewingRow.name },
                                    { label: 'Phone Number', value: viewingRow.phoneNumber },
                                    { label: 'Team', value: viewingRow.teamName ?? '—' },
                                    { label: 'Requested Plan', value: viewingRow.planName },
                                    { label: 'Status', value: viewingRow.status },
                                    { label: 'Owner Email', value: viewingRow.ownerEmail ?? '—' },
                                    { label: 'Requested At', value: fmtDate(viewingRow.createdAt) },
                                    { label: 'Updated At', value: fmtDate(viewingRow.updatedAt) },
                                ].map(f => (
                                    <div key={f.label} className="rounded-lg border bg-muted/30 px-3 py-2">
                                        <p className="text-xs text-muted-foreground">{f.label}</p>
                                        <p className="text-sm font-medium break-all">{f.value}</p>
                                    </div>
                                ))}
                            </div>
                            <div className="flex gap-2 flex-wrap">
                                <a
                                    href={`https://wa.me/${viewingRow.phoneNumber.replace(/\D/g, '')}?text=Hello ${encodeURIComponent(viewingRow.name)}, regarding your payment request for ${encodeURIComponent(viewingRow.planName)} plan...`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <Button size="sm" className="gap-1.5 bg-green-500 hover:bg-green-600">
                                        <MessageSquare className="h-3.5 w-3.5" />
                                        WhatsApp
                                        <ExternalLink className="h-3 w-3" />
                                    </Button>
                                </a>
                                <a href={`tel:${viewingRow.phoneNumber}`}>
                                    <Button size="sm" variant="outline" className="gap-1.5">
                                        <Phone className="h-3.5 w-3.5" />
                                        Call
                                    </Button>
                                </a>
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setViewingRow(null)}>Close</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Approve Dialog ── */}
            <Dialog open={!!approvingRow} onOpenChange={o => !o && setApprovingRow(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Approve Payment Request</DialogTitle>
                        <DialogDescription>
                            Select which plan to assign to <strong>{approvingRow?.teamName ?? approvingRow?.name}</strong>.
                            They requested: <strong>{approvingRow?.planName}</strong>.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-2 space-y-1.5">
                        <Label>Assign Plan</Label>
                        <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
                            <SelectTrigger><SelectValue placeholder="Select plan" /></SelectTrigger>
                            <SelectContent>
                                {plans.map(p => (
                                    <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setApprovingRow(null)}>Cancel</Button>
                        <Button
                            disabled={isPending || !selectedPlanId}
                            className="bg-emerald-500 hover:bg-emerald-600"
                            onClick={() => {
                                doAction(() => approveOfflinePayment(approvingRow!.id, parseInt(selectedPlanId)));
                                setApprovingRow(null);
                            }}
                        >
                            <CheckCircle2 className="mr-1.5 h-4 w-4" />
                            Approve & Assign Plan
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
