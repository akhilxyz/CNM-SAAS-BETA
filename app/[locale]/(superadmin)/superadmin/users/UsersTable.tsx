'use client';

import { useState, useMemo, useTransition } from 'react';
import {
    Search, Filter, MoreHorizontal, Pencil, Trash2, KeyRound,
    ShieldOff, ShieldCheck, Eye, ChevronDown, X, Users,
    CheckCircle2, Clock, Ban, Building2, Calendar
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import {
    deleteUser, editUser, suspendUser, unsuspendUser, resetUserPassword,
} from '../../admin-actions';
import type { UserWithStats } from '@/lib/db/admin-queries';

type FilterType = 'all' | 'active' | 'trial' | 'expired' | 'suspended' | 'this-week';

function getFilterLabel(f: FilterType) {
    return { all: 'All Users', active: 'Active', trial: 'Trial / Free', expired: 'Expired', suspended: 'Suspended', 'this-week': 'New This Week' }[f];
}

function userMatchesFilter(user: UserWithStats, filter: FilterType): boolean {
    if (filter === 'all') return true;
    if (filter === 'suspended') return !!user.deletedAt;

    const activeSub = user.teams.some(t => t.status === 'active');
    const hasPaidPlan = user.teams.some(t => t.plan && t.plan.toLowerCase() !== 'free');
    const hasNoActiveExpiredPlan = user.teams.some(t =>
        t.status !== 'active' && t.status !== null
    );
    const hasNoTeam = user.teams.length === 0;
    const isFreePlan = user.teams.some(t => !t.plan || t.plan.toLowerCase() === 'free');

    if (filter === 'active') return activeSub && hasPaidPlan && !user.deletedAt;
    if (filter === 'trial') return (!activeSub || isFreePlan) && !user.deletedAt && !hasExpired(user);
    if (filter === 'expired') return hasExpired(user) && !user.deletedAt;
    if (filter === 'this-week') {
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        return new Date(user.createdAt) >= oneWeekAgo && !user.deletedAt;
    }
    return true;
}

function hasExpired(user: UserWithStats): boolean {
    return user.teams.some(t =>
        t.status && t.status !== 'active' && t.status !== 'trialing'
    );
}

function getRoleBadge(role: string) {
    const map: Record<string, { label: string; class: string }> = {
        superadmin: { label: 'Super Admin', class: 'bg-red-500/15 text-red-500 border-red-500/30' },
        owner: { label: 'Owner', class: 'bg-indigo-500/15 text-indigo-500 border-indigo-500/30' },
        admin: { label: 'Admin', class: 'bg-violet-500/15 text-violet-500 border-violet-500/30' },
        member: { label: 'Member', class: 'bg-muted text-muted-foreground border-border' },
    };
    const m = map[role] ?? { label: role, class: 'bg-muted text-muted-foreground border-border' };
    return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${m.class}`}>{m.label}</span>;
}

function getStatusBadge(user: UserWithStats) {
    if (user.deletedAt) {
        return <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 text-xs font-medium text-orange-500"><Ban className="h-3 w-3" />Suspended</span>;
    }
    const activeSub = user.teams.some(t => t.status === 'active');
    if (activeSub) {
        return <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-500"><CheckCircle2 className="h-3 w-3" />Active</span>;
    }
    if (hasExpired(user)) {
        return <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-500"><X className="h-3 w-3" />Expired</span>;
    }
    const hasTrial = user.teams.some(t => t.status === 'trialing');
    if (hasTrial) {
        return <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-xs font-medium text-cyan-500"><Clock className="h-3 w-3" />Trial</span>;
    }
    return <span className="inline-flex items-center gap-1 rounded-full border border-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"><Clock className="h-3 w-3" />Free / No Plan</span>;
}

function timeAgo(date: Date | string) {
    const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
}

export default function UsersTable({ users }: { users: UserWithStats[] }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<FilterType>('all');

    // Dialogs
    const [editingUser, setEditingUser] = useState<UserWithStats | null>(null);
    const [viewingUser, setViewingUser] = useState<UserWithStats | null>(null);
    const [resetUser, setResetUser] = useState<UserWithStats | null>(null);
    const [editName, setEditName] = useState('');
    const [editEmail, setEditEmail] = useState('');
    const [editRole, setEditRole] = useState('');
    const [newPassword, setNewPassword] = useState('');

    // Filter counts
    const counts = useMemo(() => ({
        all: users.length,
        active: users.filter(u => userMatchesFilter(u, 'active')).length,
        trial: users.filter(u => userMatchesFilter(u, 'trial')).length,
        expired: users.filter(u => userMatchesFilter(u, 'expired')).length,
        suspended: users.filter(u => userMatchesFilter(u, 'suspended')).length,
        'this-week': users.filter(u => userMatchesFilter(u, 'this-week')).length,
    }), [users]);

    const filtered = useMemo(() => {
        return users
            .filter(u => userMatchesFilter(u, filter))
            .filter(u => {
                if (!search) return true;
                const q = search.toLowerCase();
                return (
                    u.email.toLowerCase().includes(q) ||
                    (u.name ?? '').toLowerCase().includes(q) ||
                    (u.whatsappNumber ?? '').includes(q)
                );
            });
    }, [users, filter, search]);

    function openEdit(user: UserWithStats) {
        setEditingUser(user);
        setEditName(user.name ?? '');
        setEditEmail(user.email);
        setEditRole(user.role);
    }

    function handleAction(fn: () => Promise<{ error?: string; success?: string }>) {
        startTransition(async () => {
            const result = await fn();
            if (result.error) toast.error(result.error);
            else { toast.success(result.success ?? 'Done'); router.refresh(); }
        });
    }

    const filterTabs: FilterType[] = ['all', 'this-week', 'active', 'trial', 'expired', 'suspended'];

    return (
        <div className="space-y-5">
            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-2">
                {filterTabs.map(f => (
                    <button
                        key={f}
                        onClick={() => setFilter(f)}
                        className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-all ${filter === f
                            ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-500'
                            : 'border-border bg-muted/30 text-muted-foreground hover:bg-muted/60'
                            }`}
                    >
                        {f === 'all' && <Users className="h-3.5 w-3.5" />}
                        {f === 'this-week' && <Calendar className="h-3.5 w-3.5 text-blue-500" />}
                        {f === 'active' && <CheckCircle2 className="h-3.5 w-3.5" />}
                        {f === 'trial' && <Clock className="h-3.5 w-3.5" />}
                        {f === 'expired' && <X className="h-3.5 w-3.5" />}
                        {f === 'suspended' && <Ban className="h-3.5 w-3.5" />}
                        {getFilterLabel(f)}
                        <span className={`rounded-full px-1.5 py-0.5 text-xs ${filter === f ? 'bg-indigo-500/20' : 'bg-muted'}`}>
                            {counts[f]}
                        </span>
                    </button>
                ))}
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search by name or email…"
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
                            <TableHead>User</TableHead>
                            <TableHead>Role</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Teams</TableHead>
                            <TableHead>Plan</TableHead>
                            <TableHead>Joined</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filtered.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                                    No users found
                                </TableCell>
                            </TableRow>
                        ) : (
                            filtered.map(user => (
                                <TableRow key={user.id} className={user.deletedAt ? 'opacity-60' : ''}>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white text-xs font-bold shrink-0">
                                                {(user.name ?? user.email)[0].toUpperCase()}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-medium text-sm truncate">{user.name || '—'}</p>
                                                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                                                {user.whatsappNumber && (
                                                    <p className="text-xs text-emerald-600/80 truncate mt-0.5 font-medium flex items-center gap-1">
                                                        <CheckCircle2 className="h-3 w-3 inline" /> {user.whatsappNumber}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>{getRoleBadge(user.role)}</TableCell>
                                    <TableCell>{getStatusBadge(user)}</TableCell>
                                    <TableCell>
                                        <span className="text-sm font-medium">{user.teams.length}</span>
                                        <span className="text-muted-foreground text-xs ml-1">team{user.teams.length !== 1 ? 's' : ''}</span>
                                    </TableCell>
                                    <TableCell>
                                        {user.teams.length === 0 ? (
                                            <span className="text-xs text-muted-foreground">No plan</span>
                                        ) : (
                                            <span className="text-xs">{user.teams[0].plan ?? 'Free'}</span>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <span className="text-xs text-muted-foreground">{timeAgo(user.createdAt)}</span>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" className="w-48">
                                                <DropdownMenuItem onClick={() => setViewingUser(user)}>
                                                    <Eye className="mr-2 h-4 w-4 text-muted-foreground" />
                                                    View Details
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => openEdit(user)}>
                                                    <Pencil className="mr-2 h-4 w-4 text-muted-foreground" />
                                                    Edit User
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => { setResetUser(user); setNewPassword(''); }}>
                                                    <KeyRound className="mr-2 h-4 w-4 text-muted-foreground" />
                                                    Reset Password
                                                </DropdownMenuItem>
                                                <DropdownMenuSeparator />
                                                {user.deletedAt ? (
                                                    <DropdownMenuItem
                                                        onClick={() => handleAction(() => unsuspendUser(user.id))}
                                                        className="text-emerald-600"
                                                    >
                                                        <ShieldCheck className="mr-2 h-4 w-4" />
                                                        Reactivate
                                                    </DropdownMenuItem>
                                                ) : (
                                                    <DropdownMenuItem
                                                        onClick={() => handleAction(() => suspendUser(user.id))}
                                                        className="text-orange-600"
                                                    >
                                                        <ShieldOff className="mr-2 h-4 w-4" />
                                                        Suspend
                                                    </DropdownMenuItem>
                                                )}
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem
                                                    onClick={() => {
                                                        if (confirm(`Delete user ${user.email}? This cannot be undone.`)) {
                                                            handleAction(() => deleteUser(user.id));
                                                        }
                                                    }}
                                                    className="text-destructive focus:text-destructive"
                                                >
                                                    <Trash2 className="mr-2 h-4 w-4" />
                                                    Delete User
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            <p className="text-xs text-muted-foreground">
                Showing {filtered.length} of {users.length} users
            </p>

            {/* ── Edit User Dialog ── */}
            <Dialog open={!!editingUser} onOpenChange={o => !o && setEditingUser(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit User</DialogTitle>
                        <DialogDescription>Update name, email, or system role.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label>Name</Label>
                            <Input value={editName} onChange={e => setEditName(e.target.value)} placeholder="Full name" />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Email</Label>
                            <Input value={editEmail} onChange={e => setEditEmail(e.target.value)} type="email" placeholder="user@example.com" />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Role</Label>
                            <Select value={editRole} onValueChange={setEditRole}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="member">Member</SelectItem>
                                    <SelectItem value="owner">Owner</SelectItem>
                                    <SelectItem value="admin">Admin</SelectItem>
                                    <SelectItem value="superadmin">Super Admin</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setEditingUser(null)}>Cancel</Button>
                        <Button
                            disabled={isPending}
                            onClick={() => {
                                handleAction(() => editUser(editingUser!.id, { name: editName, email: editEmail, role: editRole }));
                                setEditingUser(null);
                            }}
                        >
                            Save Changes
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Reset Password Dialog ── */}
            <Dialog open={!!resetUser} onOpenChange={o => !o && setResetUser(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Reset Password</DialogTitle>
                        <DialogDescription>Set a new password for <strong>{resetUser?.email}</strong>.</DialogDescription>
                    </DialogHeader>
                    <div className="py-2">
                        <Label className="mb-1.5 block">New Password</Label>
                        <Input
                            type="text"
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                            placeholder="Min. 8 characters"
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setResetUser(null)}>Cancel</Button>
                        <Button
                            disabled={isPending || newPassword.length < 8}
                            onClick={() => {
                                handleAction(() => resetUserPassword(resetUser!.id, newPassword));
                                setResetUser(null);
                            }}
                        >
                            Reset Password
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── View Details Dialog ── */}
            <Dialog open={!!viewingUser} onOpenChange={o => !o && setViewingUser(null)}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>User Details</DialogTitle>
                    </DialogHeader>
                    {viewingUser && (
                        <div className="space-y-5">
                            {/* Avatar + basic */}
                            <div className="flex items-center gap-4">
                                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white text-xl font-bold">
                                    {(viewingUser.name ?? viewingUser.email)[0].toUpperCase()}
                                </div>
                                <div>
                                    <p className="font-semibold text-lg">{viewingUser.name || '—'}</p>
                                    <p className="text-sm text-muted-foreground">{viewingUser.email}</p>
                                    {viewingUser.whatsappNumber && (
                                        <p className="text-sm text-emerald-600 font-medium">WhatsApp: {viewingUser.whatsappNumber}</p>
                                    )}
                                    <div className="flex items-center gap-2 mt-1">
                                        {getRoleBadge(viewingUser.role)}
                                        {getStatusBadge(viewingUser)}
                                    </div>
                                </div>
                            </div>

                            {/* Stats row */}
                            <div className="grid grid-cols-3 gap-3">
                                {[
                                    { label: 'Teams', value: viewingUser.teams.length },
                                    { label: 'Joined', value: new Date(viewingUser.createdAt).toLocaleDateString() },
                                    { label: 'User ID', value: `#${viewingUser.id}` },
                                ].map(s => (
                                    <div key={s.label} className="rounded-lg border bg-muted/30 p-3 text-center">
                                        <p className="text-lg font-bold">{s.value}</p>
                                        <p className="text-xs text-muted-foreground">{s.label}</p>
                                    </div>
                                ))}
                            </div>

                            {/* Teams */}
                            {viewingUser.teams.length > 0 && (
                                <div>
                                    <p className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                                        <Building2 className="h-4 w-4 text-muted-foreground" />
                                        Teams
                                    </p>
                                    <div className="space-y-2">
                                        {viewingUser.teams.map(t => (
                                            <div key={t.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                                                <span className="font-medium">{t.name}</span>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs text-muted-foreground">{t.plan ?? 'No Plan'}</span>
                                                    {t.status === 'active' ? (
                                                        <span className="text-xs text-emerald-500 font-medium">Active</span>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground">{t.status ?? '—'}</span>
                                                    )}
                                                    <Badge variant="outline" className="text-xs">{t.memberRole}</Badge>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {viewingUser.deletedAt && (
                                <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-sm text-orange-600">
                                    ⚠️ This user is <strong>suspended</strong> since {new Date(viewingUser.deletedAt).toLocaleDateString()}.
                                </div>
                            )}
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setViewingUser(null)}>Close</Button>
                        <Button onClick={() => { openEdit(viewingUser!); setViewingUser(null); }}>
                            <Pencil className="mr-2 h-4 w-4" /> Edit User
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
