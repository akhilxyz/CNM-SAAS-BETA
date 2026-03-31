'use client';

import { useState, useTransition } from 'react';
import {
    Coins, Plus, Minus, Eye, ChevronDown, ChevronUp, Search, X,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { addTokens, removeTokens } from './token-actions';

export type TokenRow = {
    teamId: number;
    teamName: string;
    balance: number;
    totalAllocated: number;
    totalSent: number;
    embeddedInstances: {
        id: string;
        displayPhoneNumber: string | null;
        businessName: string | null;
        instanceStatus: string;
    }[];
    recentLogs: {
        id: string;
        messageType: string | null;
        tokensUsed: number;
        adminNote: string | null;
        createdAt: Date;
    }[];
};

export default function TokensTable({ rows }: { rows: TokenRow[] }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [search, setSearch] = useState('');
    const [managingRow, setManagingRow] = useState<TokenRow | null>(null);
    const [mode, setMode] = useState<'add' | 'remove'>('add');
    const [amount, setAmount] = useState('');
    const [note, setNote] = useState('');
    const [expandedTeam, setExpandedTeam] = useState<number | null>(null);

    const filtered = rows.filter(r =>
        !search || r.teamName.toLowerCase().includes(search.toLowerCase())
    );

    function openManage(row: TokenRow, m: 'add' | 'remove') {
        setManagingRow(row);
        setMode(m);
        setAmount('');
        setNote('');
    }

    function doAction() {
        const amt = parseInt(amount);
        if (!amt || amt <= 0 || !managingRow) return;

        startTransition(async () => {
            const fn = mode === 'add' ? addTokens : removeTokens;
            const r = await fn(managingRow.teamId, amt, note || undefined);
            if (r.error) toast.error(r.error);
            else { toast.success(r.success ?? 'Done'); router.refresh(); }
            setManagingRow(null);
        });
    }

    function fmtDate(d: Date) {
        return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    }

    return (
        <div className="space-y-4">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search teams…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9 pr-9" />
                {search && <button className="absolute right-3 top-1/2 -translate-y-1/2" onClick={() => setSearch('')}><X className="h-4 w-4 text-muted-foreground" /></button>}
            </div>

            <div className="rounded-lg border overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableHead>Team</TableHead>
                            <TableHead>Instances</TableHead>
                            <TableHead className="text-center">Token Balance</TableHead>
                            <TableHead className="text-center">Total Sent</TableHead>
                            <TableHead className="text-center">Total Allocated</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filtered.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="py-14 text-center text-muted-foreground">
                                    No embedded signup teams found
                                </TableCell>
                            </TableRow>
                        ) : filtered.map(row => (
                            <>
                                <TableRow key={row.teamId}>
                                    <TableCell>
                                        <div>
                                            <p className="font-semibold text-sm">{row.teamName}</p>
                                            <p className="text-xs text-muted-foreground">#{row.teamId}</p>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-col gap-0.5">
                                            {row.embeddedInstances.slice(0, 2).map(inst => (
                                                <span key={inst.id} className="text-xs text-muted-foreground">
                                                    {inst.displayPhoneNumber || inst.businessName || inst.id.slice(0, 8)}
                                                </span>
                                            ))}
                                            {row.embeddedInstances.length > 2 && (
                                                <span className="text-xs text-muted-foreground">+{row.embeddedInstances.length - 2} more</span>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <span className={`text-lg font-bold ${row.balance > 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                                            {row.balance}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-center text-sm text-muted-foreground">{row.totalSent}</TableCell>
                                    <TableCell className="text-center text-sm text-muted-foreground">{row.totalAllocated}</TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <Button size="sm" className="h-7 gap-1 bg-emerald-500 hover:bg-emerald-600 text-xs text-white" onClick={() => openManage(row, 'add')}>
                                                <Plus className="h-3 w-3" /> Add
                                            </Button>
                                            <Button size="sm" variant="outline" className="h-7 gap-1 text-red-500 border-red-500/30 hover:bg-red-500/10 text-xs" onClick={() => openManage(row, 'remove')}>
                                                <Minus className="h-3 w-3" /> Remove
                                            </Button>
                                            <Button
                                                size="sm" variant="ghost" className="h-7 w-7 p-0"
                                                onClick={() => setExpandedTeam(expandedTeam === row.teamId ? null : row.teamId)}
                                            >
                                                {expandedTeam === row.teamId ? <ChevronUp className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>

                                {/* Expanded usage log */}
                                {expandedTeam === row.teamId && (
                                    <TableRow key={`log-${row.teamId}`} className="bg-muted/20">
                                        <TableCell colSpan={6} className="py-3">
                                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Recent Token Log</p>
                                            {row.recentLogs.length === 0 ? (
                                                <p className="text-xs text-muted-foreground">No logs yet</p>
                                            ) : (
                                                <div className="space-y-1.5">
                                                    {row.recentLogs.map(log => (
                                                        <div key={log.id} className="flex items-center justify-between text-xs">
                                                            <span className="text-muted-foreground">{fmtDate(log.createdAt)}</span>
                                                            <span className={`font-medium ${(log.tokensUsed ?? 0) < 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                                                                {(log.tokensUsed ?? 0) < 0 ? `+${Math.abs(log.tokensUsed ?? 0)}` : `-${log.tokensUsed}`} token{Math.abs(log.tokensUsed ?? 0) !== 1 ? 's' : ''}
                                                            </span>
                                                            <span className="text-muted-foreground capitalize">{log.messageType?.replace('_', ' ')}</span>
                                                            <span className="text-muted-foreground truncate max-w-[200px]">{log.adminNote || '—'}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                )}
                            </>
                        ))}
                    </TableBody>
                </Table>
            </div>

            {/* Add/Remove Dialog */}
            <Dialog open={!!managingRow} onOpenChange={o => !o && setManagingRow(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>{mode === 'add' ? 'Add Tokens' : 'Remove Tokens'}</DialogTitle>
                        <DialogDescription>
                            {mode === 'add' ? 'Add' : 'Remove'} tokens for <strong>{managingRow?.teamName}</strong>.
                            Current balance: <strong>{managingRow?.balance ?? 0}</strong>
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 py-2">
                        <div className="space-y-1.5">
                            <Label>Token Amount</Label>
                            <Input type="number" min="1" placeholder="e.g. 100" value={amount} onChange={e => setAmount(e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Note (optional)</Label>
                            <Input placeholder="Reason for adjustment…" value={note} onChange={e => setNote(e.target.value)} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setManagingRow(null)}>Cancel</Button>
                        <Button
                            disabled={isPending || !amount || parseInt(amount) <= 0}
                            className={mode === 'add' ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-red-500 hover:bg-red-600'}
                            onClick={doAction}
                        >
                            {mode === 'add' ? <Plus className="h-3.5 w-3.5 mr-1.5" /> : <Minus className="h-3.5 w-3.5 mr-1.5" />}
                            {mode === 'add' ? 'Add Tokens' : 'Remove Tokens'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
