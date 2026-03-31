'use client';
import React, { useState } from 'react';
import useSWR from 'swr';
import { toast } from 'sonner';
import { Loader2, Coins, Users, ClipboardList, Tag, Check, X, Plus, Pencil, Trash2 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';

const fetcher = (url: string) => fetch(url).then(r => r.json());

const statusBadge = (status: string) => {
    const colors: Record<string, string> = {
        pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
        approved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
        rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
    };
    return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors[status] ?? ''}`}>{status}</span>;
};

// ─── Teams Tab ─────────────────────────────────────────────────────────────────
function TeamsTab() {
    const { data: teams, isLoading } = useSWR('/api/admin/tokens/teams', fetcher);
    if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;
    return (
        <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-4 w-4" /> Team Token Usage</CardTitle></CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Team</TableHead>
                            <TableHead className="text-right">Total Tokens</TableHead>
                            <TableHead className="text-right">Used Tokens</TableHead>
                            <TableHead className="text-right">Remaining</TableHead>
                            <TableHead>Created</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {(teams ?? []).map((t: any) => {
                            const used = parseFloat(t.tokenUsed ?? '0');
                            const total = t.totalTokens ?? 0;
                            const remaining = Math.max(0, total - used);
                            return (
                                <TableRow key={t.id}>
                                    <TableCell className="font-medium">{t.name}</TableCell>
                                    <TableCell className="text-right">{total}</TableCell>
                                    <TableCell className="text-right">{used.toFixed(0)}</TableCell>
                                    <TableCell className="text-right">{remaining.toFixed(0)}</TableCell>
                                    <TableCell className="text-muted-foreground text-xs">{new Date(t.createdAt).toLocaleDateString()}</TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}

function WhatsAppTokenLogsTab() {
    const { data: logs, isLoading } = useSWR<Array<{
        id: string;
        teamId: number | null;
        teamName: string | null;
        tokensUsed: number;
        messageType: string | null;
        toNumber: string | null;
        adminNote: string | null;
        createdAt: string;
    }>>('/api/admin/whatsapp-tokens/usage', fetcher);

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Coins className="h-4 w-4" /> WhatsApp token usage (all teams)
                </CardTitle>
                <CardDescription>Recent WA token debits/credits across all teams.</CardDescription>
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <div className="py-6 text-center text-muted-foreground text-sm">Loading token logs...</div>
                ) : !logs?.length ? (
                    <div className="py-8 text-center text-muted-foreground border border-dashed rounded-lg">
                        <p className="text-sm">No WhatsApp token usage recorded yet.</p>
                    </div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Team</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>To</TableHead>
                                <TableHead className="text-right">Tokens</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead>Note</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {logs.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell className="font-medium">
                                        {row.teamName || `#${row.teamId ?? '—'}`}
                                    </TableCell>
                                    <TableCell className="capitalize">
                                        {row.messageType?.replace(/_/g, ' ') || '—'}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground text-sm">
                                        {row.toNumber || '—'}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        {row.tokensUsed > 0 ? `-${row.tokensUsed}` : `${row.tokensUsed}`}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground text-xs">
                                        {new Date(row.createdAt).toLocaleString()}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground text-xs max-w-xs truncate">
                                        {row.adminNote || '—'}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </CardContent>
        </Card>
    );
}

// ─── Requests Tab ──────────────────────────────────────────────────────────────
function RequestsTab() {
    const { data: requests, isLoading, mutate } = useSWR('/api/admin/tokens/requests', fetcher);
    const [actionId, setActionId] = useState<number | null>(null);

    const handle = async (id: number, action: 'approve' | 'reject') => {
        setActionId(id);
        try {
            const res = await fetch(`/api/admin/tokens/requests/${id}/${action}`, { method: 'POST' });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            toast.success(`Request ${action}d successfully`);
            mutate();
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setActionId(null);
        }
    };

    if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;

    return (
        <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ClipboardList className="h-4 w-4" /> Token Increase Requests</CardTitle></CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Team</TableHead>
                            <TableHead className="text-right">Requested Tokens</TableHead>
                            <TableHead>Contact</TableHead>
                            <TableHead>Reason</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {(requests ?? []).map((r: any) => (
                            <TableRow key={r.id}>
                                <TableCell className="font-medium">{r.teamName}</TableCell>
                                <TableCell className="text-right">{r.requestedTokens}</TableCell>
                                <TableCell className="text-muted-foreground text-sm whitespace-nowrap">{r.contactNumber ?? '—'}</TableCell>
                                <TableCell className="text-muted-foreground text-sm max-w-xs truncate">{r.reason ?? '—'}</TableCell>
                                <TableCell>{statusBadge(r.status)}</TableCell>
                                <TableCell className="text-muted-foreground text-xs">{new Date(r.createdAt).toLocaleDateString()}</TableCell>
                                <TableCell>
                                    {r.status === 'pending' && (
                                        <div className="flex gap-2">
                                            <Button size="sm" variant="default" className="bg-green-600 hover:bg-green-700 text-white h-7 px-2"
                                                disabled={actionId === r.id} onClick={() => handle(r.id, 'approve')}>
                                                {actionId === r.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3 mr-1" />} Approve
                                            </Button>
                                            <Button size="sm" variant="destructive" className="h-7 px-2"
                                                disabled={actionId === r.id} onClick={() => handle(r.id, 'reject')}>
                                                <X className="h-3 w-3 mr-1" /> Reject
                                            </Button>
                                        </div>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}

// ─── Plans Tab ─────────────────────────────────────────────────────────────────
function PlansTab() {
    const { data: plans, isLoading, mutate } = useSWR('/api/admin/token/plans', fetcher);
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState<any>(null);
    const [form, setForm] = useState({ planName: '', tokens: '', price: '', currency: 'INR', isActive: true });
    const [saving, setSaving] = useState(false);

    const openNew = () => { setEditing(null); setForm({ planName: '', tokens: '', price: '', currency: 'INR', isActive: true }); setShowForm(true); };
    const openEdit = (p: any) => { setEditing(p); setForm({ planName: p.planName, tokens: String(p.tokens), price: String(p.price), currency: p.currency, isActive: p.isActive }); setShowForm(true); };

    const save = async () => {
        setSaving(true);
        try {
            const url = editing ? `/api/admin/token/plans/${editing.id}` : '/api/admin/token/plans';
            const method = editing ? 'PUT' : 'POST';
            const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, tokens: Number(form.tokens), price: Number(form.price) }) });
            const d = await res.json();
            if (!res.ok) throw new Error(d.error);
            toast.success(editing ? 'Plan updated' : 'Plan created');
            setShowForm(false);
            mutate();
        } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
    };

    const remove = async (id: number) => {
        if (!confirm('Delete this plan?')) return;
        await fetch(`/api/admin/token/plans/${id}`, { method: 'DELETE' });
        toast.success('Plan deleted'); mutate();
    };

    if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;

    return (
        <>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div><CardTitle className="flex items-center gap-2"><Tag className="h-4 w-4" /> Token Plans</CardTitle><CardDescription>Manage purchaseable token add-on plans</CardDescription></div>
                    <Button size="sm" onClick={openNew}><Plus className="h-3.5 w-3.5 mr-1" /> Add Plan</Button>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Plan Name</TableHead>
                                <TableHead className="text-right">Tokens</TableHead>
                                <TableHead className="text-right">Price (paise)</TableHead>
                                <TableHead className="text-right">Price (INR)</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {(plans ?? []).map((p: any) => (
                                <TableRow key={p.id}>
                                    <TableCell className="font-medium">{p.planName}</TableCell>
                                    <TableCell className="text-right">{p.tokens?.toLocaleString()}</TableCell>
                                    <TableCell className="text-right">{p.price}</TableCell>
                                    <TableCell className="text-right">₹{(p.price / 100).toFixed(2)}</TableCell>
                                    <TableCell>{p.isActive ? <Badge variant="outline" className="text-green-600 border-green-200">Active</Badge> : <Badge variant="outline" className="text-red-400">Inactive</Badge>}</TableCell>
                                    <TableCell>
                                        <div className="flex gap-2">
                                            <Button size="sm" variant="ghost" onClick={() => openEdit(p)}><Pencil className="h-3.5 w-3.5" /></Button>
                                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Dialog open={showForm} onOpenChange={setShowForm}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader><DialogTitle>{editing ? 'Edit Plan' : 'New Token Plan'}</DialogTitle></DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1"><Label>Plan Name</Label><Input value={form.planName} onChange={e => setForm(f => ({ ...f, planName: e.target.value }))} placeholder="e.g. 10K Token Pack" /></div>
                        <div className="space-y-1"><Label>Tokens</Label><Input type="number" value={form.tokens} onChange={e => setForm(f => ({ ...f, tokens: e.target.value }))} placeholder="10000" /></div>
                        <div className="space-y-1"><Label>Price (in paise — 100 paise = ₹1)</Label><Input type="number" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} placeholder="19900 = ₹199" /></div>
                        <div className="flex items-center gap-2"><input type="checkbox" id="isActive" checked={form.isActive} onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))} /><Label htmlFor="isActive">Active (visible to users)</Label></div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
                        <Button onClick={save} disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Save Plan</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

export default function SuperAdminTokensManagementPage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Coins className="h-7 w-7 text-emerald-500" /> Token Management</h1>
                <p className="text-muted-foreground mt-1 text-sm">Manage team AI token limits, approve requests, and configure plans.</p>
            </div>
            <Tabs defaultValue="teams" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="teams"><Users className="h-3.5 w-3.5 mr-1.5" />Teams</TabsTrigger>
                    <TabsTrigger value="requests"><ClipboardList className="h-3.5 w-3.5 mr-1.5" />Requests</TabsTrigger>
                    <TabsTrigger value="plans"><Tag className="h-3.5 w-3.5 mr-1.5" />Plans</TabsTrigger>
                    <TabsTrigger value="wa-logs"><Coins className="h-3.5 w-3.5 mr-1.5" />WA Logs</TabsTrigger>
                </TabsList>
                <TabsContent value="teams"><TeamsTab /></TabsContent>
                <TabsContent value="requests"><RequestsTab /></TabsContent>
                <TabsContent value="plans"><PlansTab /></TabsContent>
                <TabsContent value="wa-logs"><WhatsAppTokenLogsTab /></TabsContent>
            </Tabs>
        </div>
    );
}
