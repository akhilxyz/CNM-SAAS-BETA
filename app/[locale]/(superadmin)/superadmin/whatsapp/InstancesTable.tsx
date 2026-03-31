'use client';

import { useState, useMemo, useTransition } from 'react';
import {
    Search, X, MoreHorizontal, Eye, RefreshCw, Unplug, ArrowRightLeft,
    Wifi, WifiOff, Smartphone, Bot, MessageSquare, Send, Zap, Globe,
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
import { disconnectInstance, reassignInstance, restartInstance } from './wa-actions';
import type { WAInstance } from '@/lib/db/admin-queries';

type FilterType = 'all' | 'baileys' | 'meta' | 'connected' | 'unconnected';

const filterLabels: Record<FilterType, string> = {
    all: 'All', baileys: 'Baileys', meta: 'Meta API', connected: 'Connected', unconnected: 'Unconnected',
};

function IntegrationBadge({ integration }: { integration: string }) {
    const isMeta = integration === 'WHATSAPP-BUSINESS';
    return (
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${isMeta
                ? 'border-green-500/30 bg-green-500/10 text-green-600'
                : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-500'
            }`}>
            {isMeta ? <Globe className="h-3 w-3" /> : <Smartphone className="h-3 w-3" />}
            {isMeta ? 'Meta API' : 'Baileys'}
        </span>
    );
}

function ConnectionBadge({ connected }: { connected: boolean }) {
    return connected ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-500">
            <Wifi className="h-3 w-3" /> Connected
        </span>
    ) : (
        <span className="inline-flex items-center gap-1 rounded-full border border-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            <WifiOff className="h-3 w-3" /> Not Connected
        </span>
    );
}

function fmtDate(d: Date | string | null) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function matchesFilter(r: WAInstance, f: FilterType) {
    if (f === 'all') return true;
    if (f === 'baileys') return r.integration !== 'WHATSAPP-BUSINESS';
    if (f === 'meta') return r.integration === 'WHATSAPP-BUSINESS';
    if (f === 'connected') return !!r.instanceNumber;
    if (f === 'unconnected') return !r.instanceNumber;
    return true;
}

export default function InstancesTable({
    instances,
    teams,
}: {
    instances: WAInstance[];
    teams: { id: number; name: string }[];
}) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<FilterType>('all');
    const [viewingRow, setViewingRow] = useState<WAInstance | null>(null);
    const [reassigningRow, setReassigningRow] = useState<WAInstance | null>(null);
    const [selectedTeamId, setSelectedTeamId] = useState('');

    const counts = useMemo(() => ({
        all: instances.length,
        baileys: instances.filter(r => matchesFilter(r, 'baileys')).length,
        meta: instances.filter(r => matchesFilter(r, 'meta')).length,
        connected: instances.filter(r => matchesFilter(r, 'connected')).length,
        unconnected: instances.filter(r => matchesFilter(r, 'unconnected')).length,
    }), [instances]);

    const filtered = useMemo(() => instances
        .filter(r => matchesFilter(r, filter))
        .filter(r => {
            if (!search) return true;
            const q = search.toLowerCase();
            return r.instanceName.toLowerCase().includes(q) ||
                (r.instanceNumber ?? '').includes(q) ||
                (r.teamName ?? '').toLowerCase().includes(q);
        }), [instances, filter, search]);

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
                    placeholder="Search by instance name, number, or team…"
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
                            <TableHead>Instance</TableHead>
                            <TableHead>Phone Number</TableHead>
                            <TableHead>Team</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-center">Chats</TableHead>
                            <TableHead className="text-center">Campaigns</TableHead>
                            <TableHead>Created</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filtered.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={9} className="py-12 text-center text-muted-foreground">
                                    No instances found
                                </TableCell>
                            </TableRow>
                        ) : filtered.map(row => (
                            <TableRow key={row.id}>
                                <TableCell>
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-green-500 to-emerald-600 text-white shrink-0">
                                            <Smartphone className="h-4 w-4" />
                                        </div>
                                        <div>
                                            <p className="font-medium text-sm">{row.instanceName}</p>
                                            {row.evolutionInstanceId && (
                                                <p className="text-xs text-muted-foreground font-mono truncate max-w-[120px]">{row.evolutionInstanceId}</p>
                                            )}
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <span className="text-sm font-mono">{row.instanceNumber || <span className="text-muted-foreground">—</span>}</span>
                                </TableCell>
                                <TableCell>
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium truncate max-w-[120px]">{row.teamName ?? '—'}</p>
                                        <p className="text-xs text-muted-foreground">#{row.teamId}</p>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <IntegrationBadge integration={row.integration} />
                                </TableCell>
                                <TableCell>
                                    <ConnectionBadge connected={!!row.instanceNumber} />
                                </TableCell>
                                <TableCell className="text-center">
                                    <span className="text-sm font-semibold text-indigo-500">{row.chatCount}</span>
                                </TableCell>
                                <TableCell className="text-center">
                                    <span className="text-sm font-semibold text-violet-500">{row.campaignCount}</span>
                                </TableCell>
                                <TableCell>
                                    <span className="text-xs text-muted-foreground">{fmtDate(row.createdAt)}</span>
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
                                            <DropdownMenuItem onClick={() => { setReassigningRow(row); setSelectedTeamId(row.teamId.toString()); }}>
                                                <ArrowRightLeft className="mr-2 h-4 w-4 text-muted-foreground" />
                                                Reassign Team
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => doAction(() => restartInstance(row.instanceName))}>
                                                <RefreshCw className="mr-2 h-4 w-4 text-muted-foreground" />
                                                Restart Instance
                                            </DropdownMenuItem>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                className="text-destructive focus:text-destructive"
                                                onClick={() => {
                                                    if (confirm(`Disconnect and delete "${row.instanceName}"? This cannot be undone.`)) {
                                                        doAction(() => disconnectInstance(row.id));
                                                    }
                                                }}
                                            >
                                                <Unplug className="mr-2 h-4 w-4" />
                                                Disconnect
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>

            <p className="text-xs text-muted-foreground">Showing {filtered.length} of {instances.length} instances</p>

            {/* ── View Details Dialog ── */}
            <Dialog open={!!viewingRow} onOpenChange={o => !o && setViewingRow(null)}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Instance Details</DialogTitle>
                        <DialogDescription>{viewingRow?.instanceName}</DialogDescription>
                    </DialogHeader>
                    {viewingRow && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { label: 'Instance Name', value: viewingRow.instanceName },
                                    { label: 'Phone Number', value: viewingRow.instanceNumber ?? '—' },
                                    { label: 'Team', value: viewingRow.teamName ?? '—' },
                                    { label: 'Integration', value: viewingRow.integration },
                                    { label: 'Chats', value: viewingRow.chatCount },
                                    { label: 'Campaigns', value: viewingRow.campaignCount },
                                    { label: 'Created', value: fmtDate(viewingRow.createdAt) },
                                    { label: 'Updated', value: fmtDate(viewingRow.updatedAt) },
                                ].map(f => (
                                    <div key={f.label} className="rounded-lg border bg-muted/30 px-3 py-2">
                                        <p className="text-xs text-muted-foreground">{f.label}</p>
                                        <p className="text-sm font-medium">{f.value}</p>
                                    </div>
                                ))}
                            </div>
                            {(viewingRow.metaPhoneNumberId || viewingRow.metaBusinessId) && (
                                <div className="rounded-lg border px-3 py-2 text-xs space-y-1 text-muted-foreground">
                                    {viewingRow.metaPhoneNumberId && <p><span className="font-medium text-foreground">Phone Number ID:</span> {viewingRow.metaPhoneNumberId}</p>}
                                    {viewingRow.metaBusinessId && <p><span className="font-medium text-foreground">Business ID:</span> {viewingRow.metaBusinessId}</p>}
                                </div>
                            )}
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setViewingRow(null)}>Close</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Reassign Team Dialog ── */}
            <Dialog open={!!reassigningRow} onOpenChange={o => !o && setReassigningRow(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Reassign Instance</DialogTitle>
                        <DialogDescription>
                            Move <strong>{reassigningRow?.instanceName}</strong> to a different team.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-2 space-y-1.5">
                        <Label>Assign to Team</Label>
                        <Select value={selectedTeamId} onValueChange={setSelectedTeamId}>
                            <SelectTrigger><SelectValue placeholder="Select team" /></SelectTrigger>
                            <SelectContent>
                                {teams.map(t => (
                                    <SelectItem key={t.id} value={t.id.toString()}>{t.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setReassigningRow(null)}>Cancel</Button>
                        <Button
                            disabled={isPending || !selectedTeamId}
                            onClick={() => {
                                doAction(() => reassignInstance(reassigningRow!.id, parseInt(selectedTeamId)));
                                setReassigningRow(null);
                            }}
                        >
                            Reassign
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
