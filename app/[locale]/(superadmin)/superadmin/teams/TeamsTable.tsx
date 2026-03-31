'use client';

import { useState, useMemo, useTransition } from 'react';
import {
    Search, X, MoreHorizontal, Eye, Pencil, Trash2,
    Building2, Users, Wifi, Send, BookUser, CheckCircle2,
    XCircle, Clock, Ban, Plus, ShieldCheck, ShieldOff,
    Megaphone, Cpu, ExternalLink,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem,
    DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { deleteTeam, updateTeam, editTeamDirect } from '../../admin-actions';
import type { TeamWithUsage } from '@/lib/db/admin-queries';

type FilterType = 'all' | 'active' | 'trial' | 'expired' | 'blocked';

function getFilterCounts(teams: TeamWithUsage[]) {
    return {
        all: teams.length,
        active: teams.filter(t => t.subscriptionStatus === 'active').length,
        trial: teams.filter(t => t.subscriptionStatus === 'trialing' || (!t.subscriptionStatus && !t.block)).length,
        expired: teams.filter(t => t.subscriptionStatus && t.subscriptionStatus !== 'active' && t.subscriptionStatus !== 'trialing').length,
        blocked: teams.filter(t => !!t.block).length,
    };
}

function matchesFilter(team: TeamWithUsage, f: FilterType) {
    if (f === 'all') return true;
    if (f === 'active') return team.subscriptionStatus === 'active';
    if (f === 'trial') return team.subscriptionStatus === 'trialing' || (!team.subscriptionStatus && !team.block);
    if (f === 'expired') return !!(team.subscriptionStatus && team.subscriptionStatus !== 'active' && team.subscriptionStatus !== 'trialing');
    if (f === 'blocked') return !!team.block;
    return true;
}

function StatusBadge({ team }: { team: TeamWithUsage }) {
    if (team.block) return <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-500"><Ban className="h-3 w-3" />Blocked</span>;
    if (team.subscriptionStatus === 'active') return <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-500"><CheckCircle2 className="h-3 w-3" />Active</span>;
    if (team.subscriptionStatus === 'trialing') return <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-xs font-medium text-cyan-500"><Clock className="h-3 w-3" />Trial</span>;
    if (team.subscriptionStatus) return <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-xs font-medium text-orange-500"><XCircle className="h-3 w-3" />{team.subscriptionStatus}</span>;
    return <span className="inline-flex items-center gap-1 rounded-full border border-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">No Plan</span>;
}

const filterLabels: Record<FilterType, string> = {
    all: 'All', active: 'Active', trial: 'Trial', expired: 'Expired', blocked: 'Blocked'
};
const filterIcons: Record<FilterType, React.ReactNode> = {
    all: <Building2 className="h-3.5 w-3.5" />,
    active: <CheckCircle2 className="h-3.5 w-3.5" />,
    trial: <Clock className="h-3.5 w-3.5" />,
    expired: <XCircle className="h-3.5 w-3.5" />,
    blocked: <Ban className="h-3.5 w-3.5" />,
};

interface EditState {
    name: string;
    planId: string;
    subscriptionStatus: string;
}

export default function TeamsTable({
    teams,
    plans,
}: {
    teams: TeamWithUsage[];
    plans: { id: number; name: string }[];
}) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<FilterType>('all');
    const [viewingTeam, setViewingTeam] = useState<TeamWithUsage | null>(null);
    const [editingTeam, setEditingTeam] = useState<TeamWithUsage | null>(null);
    const [editState, setEditState] = useState<EditState>({ name: '', planId: '', subscriptionStatus: '' });

    const counts = useMemo(() => getFilterCounts(teams), [teams]);

    const filtered = useMemo(() => {
        return teams
            .filter(t => matchesFilter(t, filter))
            .filter(t => {
                if (!search) return true;
                const q = search.toLowerCase();
                return t.name.toLowerCase().includes(q) || (t.planName ?? '').toLowerCase().includes(q);
            });
    }, [teams, filter, search]);

    function doAction(fn: () => Promise<{ error?: string; success?: string }>) {
        startTransition(async () => {
            const r = await fn();
            if (r.error) toast.error(r.error);
            else { toast.success(r.success ?? 'Done'); router.refresh(); }
        });
    }

    function openEdit(team: TeamWithUsage) {
        setEditingTeam(team);
        setEditState({
            name: team.name,
            planId: team.planId?.toString() ?? '',
            subscriptionStatus: team.subscriptionStatus ?? 'active',
        });
    }

    function owner(team: TeamWithUsage) {
        return team.members.find(m => m.memberRole === 'owner') ?? team.members[0] ?? null;
    }

    return (
        <div className="space-y-5">
            {/* Filter tabs */}
            <div className="flex flex-wrap gap-2">
                {(Object.keys(filterLabels) as FilterType[]).map(f => (
                    <button
                        key={f}
                        onClick={() => setFilter(f)}
                        className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-all ${filter === f
                            ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-500'
                            : 'border-border bg-muted/30 text-muted-foreground hover:bg-muted/60'
                            }`}
                    >
                        {filterIcons[f]}
                        {filterLabels[f]}
                        <span className={`rounded-full px-1.5 py-0.5 text-xs ${filter === f ? 'bg-indigo-500/20' : 'bg-muted'}`}>
                            {counts[f]}
                        </span>
                    </button>
                ))}

                <Link href="/superadmin/teams/new" className="ml-auto">
                    <Button size="sm" className="gap-1.5">
                        <Plus className="h-3.5 w-3.5" /> Create Team
                    </Button>
                </Link>
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search by team name or plan…"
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
                            <TableHead>Status</TableHead>
                            <TableHead className="text-center">Members</TableHead>
                            <TableHead className="text-center">WA</TableHead>
                            <TableHead className="text-center">Campaigns</TableHead>
                            <TableHead className="text-center">Contacts</TableHead>
                            <TableHead>Features</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filtered.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={10} className="py-12 text-center text-muted-foreground">
                                    No teams found
                                </TableCell>
                            </TableRow>
                        ) : (
                            filtered.map(team => {
                                const o = owner(team);
                                return (
                                    <TableRow key={team.id} className={team.block ? 'opacity-60' : ''}>
                                        <TableCell>
                                            <div className="flex items-center gap-2.5">
                                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-indigo-600 text-white text-xs font-bold shrink-0">
                                                    {team.name[0].toUpperCase()}
                                                </div>
                                                <div>
                                                    <p className="font-medium text-sm leading-tight">{team.name}</p>
                                                    <p className="text-xs text-muted-foreground">#{team.id}</p>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            {o ? (
                                                <div className="min-w-0">
                                                    <p className="text-sm truncate max-w-[120px]">{o.userName || '—'}</p>
                                                    <p className="text-xs text-muted-foreground truncate max-w-[120px]">{o.userEmail}</p>
                                                </div>
                                            ) : <span className="text-xs text-muted-foreground">—</span>}
                                        </TableCell>
                                        <TableCell>
                                            <span className="text-sm">{team.planName ?? <span className="text-muted-foreground text-xs">Free</span>}</span>
                                        </TableCell>
                                        <TableCell>
                                            <StatusBadge team={team} />
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <span className="font-semibold text-sm">{team.members.length}</span>
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <span className="font-semibold text-sm text-green-500">{team.instanceCount}</span>
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <span className="font-semibold text-sm text-orange-500">{team.campaignCount}</span>
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <span className="font-semibold text-sm text-indigo-500">{team.contactCount}</span>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                {/* Popup Ads toggle */}
                                                <div className="flex items-center gap-1" title="Popup Ads">
                                                    <Switch
                                                        checked={!!team.popupAds}
                                                        onCheckedChange={v => doAction(() => updateTeam(team.id, { popupAds: v }))}
                                                        className="scale-90"
                                                    />
                                                    <span className="text-xs text-muted-foreground">Ads</span>
                                                </div>
                                                {/* Block toggle */}
                                                <div className="flex items-center gap-1" title="Block team">
                                                    <Switch
                                                        checked={!!team.block}
                                                        onCheckedChange={v => doAction(() => updateTeam(team.id, { block: v }))}
                                                        className="scale-90 data-[state=checked]:bg-destructive"
                                                    />
                                                    <span className="text-xs text-muted-foreground">Block</span>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-48">
                                                    <DropdownMenuItem onClick={() => setViewingTeam(team)}>
                                                        <Eye className="mr-2 h-4 w-4 text-muted-foreground" />
                                                        View Details
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => openEdit(team)}>
                                                        <Pencil className="mr-2 h-4 w-4 text-muted-foreground" />
                                                        Edit Team
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    {team.block ? (
                                                        <DropdownMenuItem
                                                            onClick={() => doAction(() => updateTeam(team.id, { block: false }))}
                                                            className="text-emerald-600"
                                                        >
                                                            <ShieldCheck className="mr-2 h-4 w-4" />
                                                            Unblock Team
                                                        </DropdownMenuItem>
                                                    ) : (
                                                        <DropdownMenuItem
                                                            onClick={() => doAction(() => updateTeam(team.id, { block: true }))}
                                                            className="text-red-600"
                                                        >
                                                            <ShieldOff className="mr-2 h-4 w-4" />
                                                            Block Team
                                                        </DropdownMenuItem>
                                                    )}
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem
                                                        onClick={() => {
                                                            if (confirm(`Delete team "${team.name}"? This CANNOT be undone.`)) {
                                                                doAction(() => deleteTeam(team.id));
                                                            }
                                                        }}
                                                        className="text-destructive focus:text-destructive"
                                                    >
                                                        <Trash2 className="mr-2 h-4 w-4" />
                                                        Delete Team
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>
            <p className="text-xs text-muted-foreground">
                Showing {filtered.length} of {teams.length} teams
            </p>

            {/* ── View Details Dialog ── */}
            <Dialog open={!!viewingTeam} onOpenChange={o => !o && setViewingTeam(null)}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Team Details</DialogTitle>
                    </DialogHeader>
                    {viewingTeam && (
                        <div className="space-y-5">
                            {/* Identity */}
                            <div className="flex items-center gap-4">
                                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white text-2xl font-bold">
                                    {viewingTeam.name[0].toUpperCase()}
                                </div>
                                <div>
                                    <p className="font-semibold text-lg">{viewingTeam.name}</p>
                                    <p className="text-sm text-muted-foreground">{viewingTeam.planName ?? 'No Plan'} · #{viewingTeam.id}</p>
                                    <div className="mt-1"><StatusBadge team={viewingTeam} /></div>
                                </div>
                            </div>

                            {/* Usage stats */}
                            <div className="grid grid-cols-4 gap-2">
                                {[
                                    { label: 'Members', value: viewingTeam.members.length, icon: <Users className="h-4 w-4 text-indigo-500" /> },
                                    { label: 'WA Numbers', value: viewingTeam.instanceCount, icon: <Wifi className="h-4 w-4 text-green-500" /> },
                                    { label: 'Campaigns', value: viewingTeam.campaignCount, icon: <Megaphone className="h-4 w-4 text-orange-500" /> },
                                    { label: 'Contacts', value: viewingTeam.contactCount, icon: <BookUser className="h-4 w-4 text-cyan-500" /> },
                                ].map(s => (
                                    <div key={s.label} className="rounded-lg border bg-muted/30 p-3 text-center">
                                        <div className="flex justify-center mb-1">{s.icon}</div>
                                        <p className="text-xl font-bold">{s.value}</p>
                                        <p className="text-xs text-muted-foreground">{s.label}</p>
                                    </div>
                                ))}
                            </div>

                            {/* Feature flags */}
                            <div className="rounded-lg border p-3 space-y-2">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Features</p>
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                    {[
                                        { label: 'Popup Ads', value: viewingTeam.popupAds },
                                        { label: 'Blocked', value: viewingTeam.block },
                                    ].map(f => (
                                        <div key={f.label} className="flex items-center justify-between">
                                            <span className="text-muted-foreground">{f.label}</span>
                                            <span className={f.value ? 'text-emerald-500 font-medium' : 'text-muted-foreground'}>
                                                {f.value ? '✓ On' : '✗ Off'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Members list */}
                            {viewingTeam.members.length > 0 && (
                                <div>
                                    <p className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                                        <Users className="h-4 w-4 text-muted-foreground" />
                                        Members ({viewingTeam.members.length})
                                    </p>
                                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                                        {viewingTeam.members.map(m => (
                                            <div key={m.userId} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                                                <div className="min-w-0">
                                                    <p className="font-medium truncate">{m.userName || m.userEmail}</p>
                                                    <p className="text-xs text-muted-foreground truncate">{m.userEmail}</p>
                                                </div>
                                                <Badge variant="outline" className="text-xs shrink-0 ml-2">{m.memberRole}</Badge>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setViewingTeam(null)}>Close</Button>
                        <Button onClick={() => { openEdit(viewingTeam!); setViewingTeam(null); }}>
                            <Pencil className="mr-2 h-4 w-4" /> Edit Team
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Edit Team Dialog ── */}
            <Dialog open={!!editingTeam} onOpenChange={o => !o && setEditingTeam(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Team</DialogTitle>
                        <DialogDescription>Update team name, assigned plan, and subscription status.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label>Team Name</Label>
                            <Input
                                value={editState.name}
                                onChange={e => setEditState(s => ({ ...s, name: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Plan</Label>
                            <Select
                                value={editState.planId}
                                onValueChange={v => setEditState(s => ({ ...s, planId: v }))}
                            >
                                <SelectTrigger><SelectValue placeholder="Select plan" /></SelectTrigger>
                                <SelectContent>
                                    {plans.map(p => (
                                        <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label>Subscription Status</Label>
                            <Select
                                value={editState.subscriptionStatus}
                                onValueChange={v => setEditState(s => ({ ...s, subscriptionStatus: v }))}
                            >
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="active">Active</SelectItem>
                                    <SelectItem value="trialing">Trialing</SelectItem>
                                    <SelectItem value="past_due">Past Due</SelectItem>
                                    <SelectItem value="canceled">Canceled</SelectItem>
                                    <SelectItem value="unpaid">Unpaid</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setEditingTeam(null)}>Cancel</Button>
                        <Button
                            disabled={isPending}
                            onClick={() => {
                                startTransition(async () => {
                                    const r = await editTeamDirect(editingTeam!.id, editState);
                                    if (r?.error) toast.error(r.error);
                                    else { toast.success('Team updated'); router.refresh(); setEditingTeam(null); }
                                });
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
