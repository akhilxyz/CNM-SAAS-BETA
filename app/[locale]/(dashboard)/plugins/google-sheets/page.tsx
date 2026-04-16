'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sheet, Plus, Trash2, ExternalLink, Loader2, Pencil, Eye, Save } from 'lucide-react';
import { toast } from 'sonner';

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch');
    return res.json();
};

interface SheetEntry {
    id: string;
    name: string;
    url: string;
}

export default function GoogleSheetsPluginPage() {
    const { data, mutate, isLoading } = useSWR('/api/google-sheets', fetcher);
    const sheets: SheetEntry[] = data?.sheets || [];

    // Active workspace shown in iframe
    const [activeSheetId, setActiveSheetId] = useState<string | null>(null);

    // Add modal state
    const [addOpen, setAddOpen] = useState(false);
    const [addName, setAddName] = useState('');
    const [addUrl, setAddUrl] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    // Edit modal state
    const [editSheet, setEditSheet] = useState<SheetEntry | null>(null);
    const [editName, setEditName] = useState('');
    const [editUrl, setEditUrl] = useState('');
    const [isUpdating, setIsUpdating] = useState(false);

    // Delete confirm state
    const [deleting, setDeleting] = useState<string | null>(null);

    const getEmbedUrl = (rawUrl: string) => {
        const match = rawUrl.match(/\/d\/([a-zA-Z0-9-_]+)/);
        if (match) return `https://docs.google.com/spreadsheets/d/${match[1]}/edit?widget=true&headers=false`;
        return rawUrl;
    };

    const activeSheet = sheets.find(s => s.id === activeSheetId) || sheets[0] || null;

    const handleAdd = async () => {
        if (!addName.trim() || !addUrl.trim()) return toast.error('Provide both a name and URL.');
        setIsSaving(true);
        try {
            const res = await fetch('/api/google-sheets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: addName.trim(), url: addUrl.trim() }),
            });
            if (!res.ok) throw new Error('Failed to save');
            const result = await res.json();
            toast.success('Workspace added!');
            mutate();
            setAddName(''); setAddUrl('');
            setAddOpen(false);
            setActiveSheetId(result.sheet.id);
        } catch (e: any) { toast.error(e.message); }
        finally { setIsSaving(false); }
    };

    const openEdit = (sheet: SheetEntry) => {
        setEditSheet(sheet);
        setEditName(sheet.name);
        setEditUrl(sheet.url);
    };

    const handleUpdate = async () => {
        if (!editSheet) return;
        if (!editName.trim() || !editUrl.trim()) return toast.error('Provide both a name and URL.');
        setIsUpdating(true);
        try {
            // Delete old + add new (simple strategy using existing API)
            const res = await fetch(`/api/google-sheets?id=${editSheet.id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error('Failed to update');

            const addRes = await fetch('/api/google-sheets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: editName.trim(), url: editUrl.trim() }),
            });
            if (!addRes.ok) throw new Error('Failed to update');
            const result = await addRes.json();
            toast.success('Workspace updated!');
            mutate();
            setEditSheet(null);
            setActiveSheetId(result.sheet.id);
        } catch (e: any) { toast.error(e.message); }
        finally { setIsUpdating(false); }
    };

    const handleDelete = async (id: string) => {
        setDeleting(id);
        try {
            const res = await fetch(`/api/google-sheets?id=${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error('Failed to delete');
            toast.success('Workspace removed');
            if (activeSheetId === id) setActiveSheetId(null);
            mutate();
        } catch (e: any) { toast.error(e.message); }
        finally { setDeleting(null); }
    };

    return (
        <div className="flex flex-col h-full bg-muted/20">
            {/* Header */}
            <header className="px-8 py-5 bg-background border-b sticky top-0 z-10 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-500/10 rounded-lg">
                        <Sheet className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold">Google Sheets Workspaces</h1>
                        <p className="text-xs text-muted-foreground">Manage, view, and edit your Google Sheets directly from the dashboard.</p>
                    </div>
                </div>
                <Button
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
                    onClick={() => setAddOpen(true)}
                >
                    <Plus className="w-4 h-4" /> Add Workspace
                </Button>
            </header>

            {/* Main */}
            <main className="flex-1 overflow-hidden flex flex-col">
                {isLoading ? (
                    <div className="flex flex-1 items-center justify-center">
                        <Loader2 className="animate-spin w-8 h-8 text-muted-foreground" />
                    </div>
                ) : sheets.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center text-center gap-4 p-8">
                        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 rounded-full">
                            <Sheet className="w-10 h-10 text-emerald-400" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold mb-1">No Workspaces Yet</h2>
                            <p className="text-sm text-muted-foreground max-w-sm">Add a Google Sheet workspace by clicking the button above. Make sure your sheet sharing is set to "Anyone with link can edit".</p>
                        </div>
                        <Button className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setAddOpen(true)}>
                            <Plus className="w-4 h-4" /> Add Your First Workspace
                        </Button>
                    </div>
                ) : (
                    <Tabs
                        value={activeSheetId || sheets[0]?.id}
                        onValueChange={setActiveSheetId}
                        className="flex flex-col flex-1 overflow-hidden"
                    >
                        {/* Tab bar */}
                        <div className="bg-background border-b px-6 pt-3 overflow-x-auto">
                            <div className="flex items-center gap-2">
                                <TabsList className="bg-transparent p-0 h-auto gap-1">
                                    {sheets.map((sheet) => (
                                        <TabsTrigger
                                            key={sheet.id}
                                            value={sheet.id}
                                            className="flex items-center gap-2 px-4 py-2 rounded-t-lg rounded-b-none border border-b-0 data-[state=active]:bg-background data-[state=active]:border-border data-[state=active]:shadow-none data-[state=inactive]:bg-muted/40 data-[state=inactive]:text-muted-foreground text-sm"
                                        >
                                            <Sheet className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                            <span className="max-w-[120px] truncate">{sheet.name}</span>
                                        </TabsTrigger>
                                    ))}
                                </TabsList>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="gap-1.5 h-8 text-xs text-muted-foreground hover:text-foreground ml-1"
                                    onClick={() => setAddOpen(true)}
                                >
                                    <Plus className="w-3.5 h-3.5" /> New
                                </Button>
                            </div>
                        </div>

                        {/* Tab panels */}
                        {sheets.map((sheet) => (
                            <TabsContent
                                key={sheet.id}
                                value={sheet.id}
                                className="flex-1 overflow-hidden mt-0 flex flex-col"
                            >
                                {/* Toolbar */}
                                <div className="flex items-center justify-between px-6 py-2.5 bg-muted/20 border-b gap-4">
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground overflow-hidden">
                                        <Eye className="w-4 h-4 shrink-0" />
                                        <span className="truncate text-xs font-mono">{sheet.url}</span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="gap-1.5 h-8 text-xs"
                                            onClick={() => openEdit(sheet)}
                                        >
                                            <Pencil className="w-3.5 h-3.5" /> Edit
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="gap-1.5 h-8 text-xs"
                                            asChild
                                        >
                                            <a href={sheet.url} target="_blank" rel="noreferrer">
                                                <ExternalLink className="w-3.5 h-3.5" /> Open in Google
                                            </a>
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-8 w-8 p-0 text-muted-foreground hover:text-red-500"
                                            disabled={deleting === sheet.id}
                                            onClick={() => handleDelete(sheet.id)}
                                        >
                                            {deleting === sheet.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                                        </Button>
                                    </div>
                                </div>

                                {/* Iframe */}
                                <div className="flex-1 bg-white relative">
                                    <iframe
                                        src={getEmbedUrl(sheet.url)}
                                        className="absolute inset-0 w-full h-full border-none"
                                        title={sheet.name}
                                        allow="clipboard-read; clipboard-write"
                                    />
                                </div>
                            </TabsContent>
                        ))}
                    </Tabs>
                )}
            </main>

            {/* ── Add Modal ── */}
            <Dialog open={addOpen} onOpenChange={setAddOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Sheet className="w-5 h-5 text-emerald-600" /> Add Google Sheet Workspace
                        </DialogTitle>
                        <DialogDescription>
                            Paste your Google Sheet URL and give it a memorable name. Ensure sharing is set to "Anyone with link can edit".
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label>Workspace Name</Label>
                            <Input
                                placeholder="e.g. Q3 Sales Leads"
                                value={addName}
                                onChange={e => setAddName(e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Google Sheet URL</Label>
                            <Input
                                placeholder="https://docs.google.com/spreadsheets/d/..."
                                value={addUrl}
                                onChange={e => setAddUrl(e.target.value)}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
                        <Button
                            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                            onClick={handleAdd}
                            disabled={isSaving}
                        >
                            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            Save Workspace
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Edit Modal ── */}
            <Dialog open={!!editSheet} onOpenChange={(o) => !o && setEditSheet(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Pencil className="w-5 h-5 text-emerald-600" /> Edit Workspace
                        </DialogTitle>
                        <DialogDescription>Update the name or URL for this workspace.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label>Workspace Name</Label>
                            <Input
                                placeholder="e.g. Q3 Sales Leads"
                                value={editName}
                                onChange={e => setEditName(e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Google Sheet URL</Label>
                            <Input
                                placeholder="https://docs.google.com/spreadsheets/d/..."
                                value={editUrl}
                                onChange={e => setEditUrl(e.target.value)}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setEditSheet(null)}>Cancel</Button>
                        <Button
                            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                            onClick={handleUpdate}
                            disabled={isUpdating}
                        >
                            {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            Update Workspace
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
