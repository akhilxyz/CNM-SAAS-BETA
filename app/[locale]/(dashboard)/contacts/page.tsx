'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import useSWR, { mutate as globalMutate } from 'swr';
import useSWRInfinite from 'swr/infinite';
import {
    Search, User as UserIcon, Filter, MoreVertical,
    Edit, Trash2, Phone,
    Save, X, Loader2, Plus, Upload, Tag, Download, Ban, ShoppingCart
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import Papa from 'papaparse';

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) {
        let err = new Error('An error occurred while fetching the data.');
        try { const data = await res.json(); if (data.error) err.message = data.error; } catch (e) { }
        throw err;
    }
    return res.json();
};

type Contact = {
    id: number;
    name: string;
    phone?: string;
    profilePicUrl?: string;
    notes?: string;
    assignedUser?: { id: number; name: string; email: string };
    funnelStage?: { id: number; name: string };
    tags: { id: number; name: string; color: string }[];
    isBlocked?: boolean;
};

export default function ContactsPage() {
    const t = useTranslations('ContactsPage');
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');

    const [filterStage, setFilterStage] = useState<string>('all');
    const [filterAgent, setFilterAgent] = useState<string>('all');
    const [filterBlocked, setFilterBlocked] = useState<string>('all');
    const [filterWooCommerce, setFilterWooCommerce] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery), 500);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const getKey = (pageIndex: number, previousPageData: any) => {
        if (previousPageData && !previousPageData.nextCursor) return null;
        const q = debouncedSearchQuery ? `&q=${encodeURIComponent(debouncedSearchQuery)}` : '';
        return `/api/contacts/list?page=${pageIndex + 1}&limit=50${q}`;
    };

    const { data, size, setSize, mutate: mutateList, isLoading } = useSWRInfinite(getKey, fetcher);

    const contacts = data ? data.flatMap(page => {
        if (Array.isArray(page)) return page;
        return page?.contacts || [];
    }).filter(Boolean) : [];
    const isLoadingMore = isLoading || (size > 0 && data && typeof data[size - 1] === "undefined");

    // Support both raw arrays (legacy) and { contacts, nextCursor } format
    const firstPage = data?.[0];
    const isEmpty = firstPage ? (Array.isArray(firstPage) ? firstPage.length === 0 : firstPage.contacts?.length === 0) : true;

    const lastPage = data?.[data.length - 1];
    const isReachingEnd = isEmpty || (lastPage && (Array.isArray(lastPage) || lastPage.nextCursor === null));

    const observerTarget = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const observer = new IntersectionObserver(
            entries => {
                if (entries[0].isIntersecting && !isReachingEnd && !isLoadingMore) {
                    setSize(size + 1);
                }
            },
            { threshold: 1.0 }
        );
        if (observerTarget.current) {
            observer.observe(observerTarget.current);
        }
        return () => {
            if (observerTarget.current) observer.unobserve(observerTarget.current);
        };
    }, [isReachingEnd, isLoadingMore, setSize, size]);

    // filteredContacts is defined further below now

    const { data: teamData } = useSWR('/api/team', fetcher);
    const { data: funnelStages } = useSWR<any[]>('/api/funnel-stages', fetcher);
    const { data: allTags } = useSWR<any[]>('/api/tags', fetcher);
    const { data: wooFeature } = useSWR('/api/features?name=isWooCommerceEnabled', fetcher, { revalidateOnFocus: false });

    const agents = teamData?.teamMembers?.map((tm: any) => tm.user) || [];

    const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isAddOpen, setIsAddOpen] = useState(false);

    // Import & Tag States
    const [isImportOpen, setIsImportOpen] = useState(false);
    const [isAddTagOpen, setIsAddTagOpen] = useState(false);
    const [isBulkDeleteTagOpen, setIsBulkDeleteTagOpen] = useState(false);
    const [importFile, setImportFile] = useState<File | null>(null);
    const [newTagName, setNewTagName] = useState('');
    const [newTagColor, setNewTagColor] = useState('gray');
    const [bulkDeleteTagId, setBulkDeleteTagId] = useState<string>('');

    const fileInputRef = useRef<HTMLInputElement>(null);

    const [addName, setAddName] = useState('');
    const [addPhone, setAddPhone] = useState('');
    const [addNotes, setAddNotes] = useState('');
    const [addInstanceId, setAddInstanceId] = useState<string>('');

    // Edit Form State
    const [editName, setEditName] = useState('');
    const [editNotes, setEditNotes] = useState('');
    const [editAgentId, setEditAgentId] = useState<string>('null');
    const [editStageId, setEditStageId] = useState<string>('null');
    const [editTagIds, setEditTagIds] = useState<Set<number>>(new Set());

    const filteredContacts = useMemo(() => {
        if (!contacts) return [];
        return contacts.filter((c: any) => {
            if (debouncedSearchQuery) {
                const q = debouncedSearchQuery.toLowerCase();
                const matchesSearch = c.name?.toLowerCase().includes(q) || (c.phone && c.phone.includes(debouncedSearchQuery));
                if (!matchesSearch) return false;
            }
            if (filterStage !== 'all') {
                if (filterStage === 'null' && c.funnelStage) return false;
                if (filterStage !== 'null' && c.funnelStage?.id?.toString() !== filterStage) return false;
            }
            if (filterAgent !== 'all') {
                if (filterAgent === 'null' && c.assignedUser) return false;
                if (filterAgent !== 'null' && c.assignedUser?.id?.toString() !== filterAgent) return false;
            }
            if (filterBlocked !== 'all') {
                if (filterBlocked === 'blocked' && !c.isBlocked) return false;
                if (filterBlocked === 'unblocked' && c.isBlocked) return false;
            }
            if (filterWooCommerce) {
                const hasWooTag = c.tags?.some((tag: any) => tag?.name?.toLowerCase() === 'woocommerce');
                if (!hasWooTag) return false;
            }
            return true;
        });
    }, [contacts, debouncedSearchQuery, filterStage, filterAgent, filterBlocked, filterWooCommerce]);

    const handleBlockToggle = async (contact: Contact) => {
        try {
            const body = { isBlocked: !contact.isBlocked };
            const res = await fetch(`/api/contacts/${contact.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            if (!res.ok) throw new Error('Failed to update blocked status');
            mutateList();
            toast.success(contact.isBlocked ? 'Contact unblocked' : 'Contact blocked');
        } catch (error) {
            toast.error('Error updating blocked status');
        }
    };

    const handleEditClick = (contact: Contact) => {
        setSelectedContact(contact);
        setEditName(contact.name);
        setEditNotes(contact.notes || '');
        setEditAgentId(contact.assignedUser?.id.toString() || 'null');
        setEditStageId(contact.funnelStage?.id.toString() || 'null');
        setEditTagIds(new Set(contact.tags.map(t => t.id)));
        setIsEditOpen(true);
    };

    const handleDeleteClick = (contact: Contact) => {
        setSelectedContact(contact);
        setIsDeleteOpen(true);
    };

    const handleSave = async () => {
        if (!selectedContact) return;
        setIsSaving(true);
        try {
            const body = {
                name: editName,
                notes: editNotes,
                assignedUserId: editAgentId === 'null' ? null : editAgentId,
                funnelStageId: editStageId === 'null' ? null : editStageId,
                tagIds: Array.from(editTagIds)
            };

            const res = await fetch(`/api/contacts/${selectedContact.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (!res.ok) throw new Error('Failed to update');

            mutateList();
            toast.success(t('toasts.update_success'));
            setIsEditOpen(false);
        } catch (error) {
            toast.error(t('toasts.update_error'));
        } finally {
            setIsSaving(false);
        }
    };



    const handleAddContact = async () => {
        if (!addName || !addPhone) {
            toast.error(t('toasts.validation_error') || 'Name and Phone are required');
            return;
        }
        setIsSaving(true);
        try {
            const res = await fetch('/api/contacts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: addName,
                    phone: addPhone,
                    notes: addNotes,
                    instanceId: addInstanceId || (teamData?.evolutionInstances?.[0]?.id)
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to create contact');

            mutateList();
            toast.success(t('toasts.create_success') || 'Contact created successfully');
            setIsAddOpen(false);
            setAddName('');
            setAddPhone('');
            setAddNotes('');
            setAddInstanceId('');
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleAddTag = async () => {
        if (!newTagName.trim()) {
            toast.error(t('toasts.validation_error') || 'Tag Name is required');
            return;
        }
        setIsSaving(true);
        try {
            const res = await fetch('/api/tags', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: newTagName, color: newTagColor }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to create tag');

            globalMutate('/api/tags');
            toast.success('Tag created successfully');
            setIsAddTagOpen(false);
            setNewTagName('');
            setNewTagColor('gray');
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDownloadTemplate = () => {
        const csvContent = "data:text/csv;charset=utf-8,Name,Phone,Tags\nJohn Doe,1234567890,\"VIP, Customer\"\nJane Smith,0987654321,Lead";
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "Contacts_Import_Template.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleDownloadExcelTemplate = async () => {
        try {
            const XLSX = await import('xlsx');
            const ws = XLSX.utils.json_to_sheet([
                { Name: "John Doe", Phone: "1234567890", Tags: "VIP, Customer" },
                { Name: "Jane Smith", Phone: "0987654321", Tags: "Lead" }
            ]);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Template");
            XLSX.writeFile(wb, "Contacts_Import_Template.xlsx");
        } catch (error) {
            toast.error("Failed to generate Excel template");
        }
    };

    const processUploadData = async (rows: any[]) => {
        const formattedContacts = rows.map((row: any) => {
            let tags: string[] = [];
            if (row.Tags) {
                tags = String(row.Tags).split(/[,;|]/).map((t: string) => t.trim()).filter((t: string) => t);
            }
            return {
                name: row.Name || '',
                phone: String(row.Phone || row.PhoneNumber || row.phone || row.Phone_Number || ''),
                tags: tags
            };
        }).filter(r => r.name && r.phone);

        if (formattedContacts.length === 0) {
            toast.error("No valid contacts found. Verify column names are 'Name' and 'Phone'.");
            setIsSaving(false);
            return;
        }

        try {
            const res = await fetch('/api/contacts/import', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contacts: formattedContacts })
            });

            const data = await res.json();

            if (!res.ok) throw new Error(data.error || 'Failed to import contacts');

            mutateList();
            toast.success(`Import complete! Imported: ${data.imported}, Skipped: ${data.skipped}`);
            setIsImportOpen(false);
            setImportFile(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleImportContacts = () => {
        if (!importFile) {
            toast.error("Please select a file first");
            return;
        }

        setIsSaving(true);
        const isExcel = importFile.name.toLowerCase().endsWith('.xlsx') || importFile.name.toLowerCase().endsWith('.xls');

        if (isExcel) {
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const data = new Uint8Array(e.target?.result as ArrayBuffer);
                    const XLSX = await import('xlsx');
                    const workbook = XLSX.read(data, { type: 'array' });
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];
                    const rows = XLSX.utils.sheet_to_json(worksheet);

                    await processUploadData(rows);
                } catch (err: any) {
                    toast.error(`Excel Parsing Error: ${err.message}`);
                    setIsSaving(false);
                }
            };
            reader.readAsArrayBuffer(importFile);
        } else {
            Papa.parse(importFile, {
                header: true,
                skipEmptyLines: true,
                complete: async function (results) {
                    await processUploadData(results.data as any[]);
                },
                error: function (error) {
                    toast.error(`CSV Parsing Error: ${error.message}`);
                    setIsSaving(false);
                }
            });
        }
    };

    const handleConfirmDelete = async () => {
        if (!selectedContact) return;
        setIsSaving(true);
        try {
            const res = await fetch(`/api/contacts/${selectedContact.id}`, {
                method: 'DELETE'
            });
            if (!res.ok) throw new Error('Failed to delete');

            mutateList();
            toast.success(t('toasts.delete_success'));
            setIsDeleteOpen(false);
        } catch (error) {
            toast.error(t('toasts.delete_error'));
        } finally {
            setIsSaving(false);
        }
    };

    const handleConfirmBulkDeleteTag = async () => {
        if (!bulkDeleteTagId) {
            toast.error("Please select a tag");
            return;
        }
        setIsSaving(true);
        try {
            const res = await fetch(`/api/contacts/bulk-by-tag?tagId=${bulkDeleteTagId}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to delete contacts');

            mutateList();
            toast.success(`Successfully deleted ${data.deletedCount} contacts`);
            setIsBulkDeleteTagOpen(false);
            setBulkDeleteTagId('');
        } catch (error: any) {
            toast.error(error.message || 'Error deleting contacts');
        } finally {
            setIsSaving(false);
        }
    };

    const toggleTag = (tagId: number) => {
        const newSet = new Set(editTagIds);
        if (newSet.has(tagId)) newSet.delete(tagId);
        else newSet.add(tagId);
        setEditTagIds(newSet);
    };

    return (
        <div className="flex flex-col h-full bg-muted p-6 overflow-hidden">
            <header className="flex justify-between items-center mb-6 shrink-0">
                <div>
                    <h1 className="text-2xl font-bold text-foreground">{t('header_title')}</h1>
                    <p className="text-sm text-muted-foreground">{t('header_subtitle')}</p>
                </div>
            </header>

            {/* Toolbar */}
            <div className="flex items-center gap-4 mb-4 shrink-0">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder={t('search_placeholder')}
                        className="pl-10 bg-background"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div className="flex items-center gap-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" className="bg-background hidden sm:flex">
                                <Filter className="h-4 w-4 mr-2" /> {t('filter_btn')}
                                {(filterStage !== 'all' || filterAgent !== 'all' || filterBlocked !== 'all' || filterWooCommerce) && (
                                    <Badge variant="secondary" className="ml-2 h-5 px-1.5 text-[10px]">Active</Badge>
                                )}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-64 p-4 space-y-4">
                            <div className="space-y-2">
                                <Label className="text-xs font-semibold uppercase text-muted-foreground">Status</Label>
                                <Select value={filterBlocked} onValueChange={setFilterBlocked}>
                                    <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Contacts</SelectItem>
                                        <SelectItem value="unblocked">Active Only</SelectItem>
                                        <SelectItem value="blocked">Blocked Only</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs font-semibold uppercase text-muted-foreground">Funnel Stage</Label>
                                <Select value={filterStage} onValueChange={setFilterStage}>
                                    <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Stages</SelectItem>
                                        <SelectItem value="null">No Stage</SelectItem>
                                        {funnelStages?.map((s: any) => (
                                            <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs font-semibold uppercase text-muted-foreground">Agent</Label>
                                <Select value={filterAgent} onValueChange={setFilterAgent}>
                                    <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Agents</SelectItem>
                                        <SelectItem value="null">Unassigned</SelectItem>
                                        {agents.map((a: any) => (
                                            <SelectItem key={a.id} value={a.id.toString()}>{a.name || a.email}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            {wooFeature?.hasAccess && (
                                <div className="space-y-2">
                                    <Label className="text-xs font-semibold uppercase text-muted-foreground">WooCommerce</Label>
                                    <button
                                        onClick={() => setFilterWooCommerce(!filterWooCommerce)}
                                        className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm transition-colors ${filterWooCommerce ? 'bg-purple-600 text-white border-purple-600' : 'border-border hover:bg-muted'}`}
                                    >
                                        <ShoppingCart className="h-4 w-4" />
                                        WooCommerce Customers
                                        {filterWooCommerce && <span className="ml-auto text-xs">✓</span>}
                                    </button>
                                </div>
                            )}
                            <Button variant="ghost" className="w-full text-xs h-8" onClick={() => { setFilterStage('all'); setFilterAgent('all'); setFilterBlocked('all'); setFilterWooCommerce(false); }}>Clear Filters</Button>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <Button variant="outline" onClick={() => setIsImportOpen(true)} className="bg-background">
                        <Upload className="h-4 w-4 mr-1 sm:mr-2" /> <span className="hidden sm:inline">Import</span>
                    </Button>
                    <Button variant="outline" onClick={() => setIsAddTagOpen(true)} className="bg-background">
                        <Tag className="h-4 w-4 mr-1 sm:mr-2" /> <span className="hidden sm:inline">Add Tag</span>
                    </Button>
                    <Button variant="outline" onClick={() => setIsBulkDeleteTagOpen(true)} className="bg-background text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/20 hidden sm:flex">
                        <Trash2 className="h-4 w-4 mr-1 sm:mr-2" /> <span>Delete by Tag</span>
                    </Button>
                    <Button onClick={() => setIsAddOpen(true)}>
                        <Plus className="h-4 w-4 mr-1 sm:mr-2" /> {t('add_contact_btn') || 'Add Contact'}
                    </Button>
                </div>
            </div>

            {/* Data Table / List */}
            <div className="flex-1 bg-background rounded-xl border border-border shadow-sm overflow-hidden flex flex-col">
                <div className="grid grid-cols-12 gap-4 p-4 border-b bg-muted/50 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <div className="col-span-4">{t('table_header.contact')}</div>
                    <div className="col-span-2">{t('table_header.stage')}</div>
                    <div className="col-span-2">{t('table_header.agent')}</div>
                    <div className="col-span-3">{t('table_header.tags')}</div>
                    <div className="col-span-1 text-right">{t('table_header.actions')}</div>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {isLoading && filteredContacts.length === 0 ? (
                        <div className="flex justify-center items-center h-40">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : filteredContacts.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                            <UserIcon className="h-12 w-12 mb-2 opacity-20" />
                            <p>{t('no_contacts_found')}</p>
                        </div>
                    ) : (
                        filteredContacts.map(contact => (
                            <div key={contact.id} className="grid grid-cols-12 gap-4 p-4 border-b last:border-0 hover:bg-muted transition-colors items-center">
                                {/* Name & Phone */}
                                <div className="col-span-4 flex items-center gap-3">
                                    <Avatar className="h-10 w-10 border border-border">
                                        <AvatarImage src={contact.profilePicUrl} />
                                        <AvatarFallback className="bg-primary/10 text-primary">{contact.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                                    </Avatar>
                                    <div className="overflow-hidden">
                                        <p className="font-medium text-foreground truncate">{contact.name}</p>
                                        <div className="flex items-center text-xs text-muted-foreground">
                                            <Phone className="h-3 w-3 mr-1" />
                                            {contact.phone || 'N/A'}
                                        </div>
                                    </div>
                                    {contact.isBlocked && (
                                        <Badge variant="destructive" className="ml-2 py-0 h-5 text-[10px]">Blocked</Badge>
                                    )}
                                </div>

                                {/* Funnel Stage */}
                                <div className="col-span-2">
                                    {contact.funnelStage ? (
                                        <Badge variant="outline" className="bg-muted font-normal border-border">
                                            {contact.funnelStage.name}
                                        </Badge>
                                    ) : (
                                        <span className="text-xs text-muted-foreground italic">{t('no_stage')}</span>
                                    )}
                                </div>

                                {/* Agent */}
                                <div className="col-span-2 flex items-center gap-2">
                                    {contact.assignedUser ? (
                                        <>
                                            <Avatar className="h-6 w-6">
                                                <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                                                    {contact?.assignedUser?.name?.substring(0, 2).toUpperCase()}
                                                </AvatarFallback>
                                            </Avatar>
                                            <span className="text-sm text-foreground truncate">{contact?.assignedUser?.name}</span>
                                        </>
                                    ) : (
                                        <span className="text-xs text-muted-foreground italic">{t('unassigned')}</span>
                                    )}
                                </div>

                                {/* Tags */}
                                <div className="col-span-3 flex flex-wrap gap-1">
                                    {contact.tags.slice(0, 3).map((tag: any) => (
                                        <Badge key={tag.id} variant="secondary" className="text-[10px] px-1.5 h-5">
                                            {tag.name}
                                        </Badge>
                                    ))}
                                    {contact.tags.length > 3 && (
                                        <Badge variant="secondary" className="text-[10px] px-1.5 h-5">+{contact.tags.length - 3}</Badge>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="col-span-1 flex justify-end">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                                                <MoreVertical className="h-4 w-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuItem onClick={() => handleEditClick(contact)}>
                                                <Edit className="h-4 w-4 mr-2" /> {t('edit_menu')}
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => handleBlockToggle(contact)}>
                                                <Ban className="h-4 w-4 mr-2" /> {contact.isBlocked ? 'Unblock' : 'Block'}
                                            </DropdownMenuItem>
                                            <DropdownMenuItem className="text-destructive focus:text-destructive focus:bg-destructive/10" onClick={() => handleDeleteClick(contact)}>
                                                <Trash2 className="h-4 w-4 mr-2" /> {t('delete_menu')}
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </div>
                        ))
                    )}
                    {isLoadingMore && filteredContacts.length > 0 && (
                        <div className="flex justify-center p-4">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    )}
                    <div ref={observerTarget} style={{ height: '10px' }} />
                </div>
            </div>

            {/* Edit Slide-over */}
            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>{t('edit_dialog.title')}</DialogTitle>
                        <DialogDescription>{t('edit_dialog.description')}</DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="c-name">{t('edit_dialog.name_label')}</Label>
                            <Input id="c-name" value={editName} onChange={e => setEditName(e.target.value)} />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label>{t('edit_dialog.stage_label')}</Label>
                                <Select value={editStageId} onValueChange={setEditStageId}>
                                    <SelectTrigger><SelectValue placeholder={t('edit_dialog.select_stage')} /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="null">{t('edit_dialog.no_stage_option')}</SelectItem>
                                        {funnelStages?.map((s: any) => (
                                            <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-2">
                                <Label>{t('edit_dialog.agent_label')}</Label>
                                <Select value={editAgentId} onValueChange={setEditAgentId}>
                                    <SelectTrigger><SelectValue placeholder={t('edit_dialog.assign_to_placeholder')} /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="null">{t('edit_dialog.unassigned_option')}</SelectItem>
                                        {agents.map((a: any) => (
                                            <SelectItem key={a.id} value={a.id.toString()}>{a.name || a.email}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label>{t('edit_dialog.tags_label')}</Label>
                            <div className="flex flex-wrap gap-2 p-3 border rounded-md min-h-[60px] bg-muted/50">
                                {allTags?.map((tag: any) => {
                                    const isSelected = editTagIds.has(tag.id);
                                    return (
                                        <Badge
                                            key={tag.id}
                                            variant={isSelected ? "default" : "outline"}
                                            className={`cursor-pointer select-none ${!isSelected ? 'bg-background text-foreground hover:bg-muted' : ''}`}
                                            onClick={() => toggleTag(tag.id)}
                                        >
                                            {tag.name}
                                            {isSelected && <X className="h-3 w-3 ml-1" />}
                                        </Badge>
                                    );
                                })}
                                {(!allTags || allTags.length === 0) && <span className="text-xs text-muted-foreground">{t('edit_dialog.no_tags_avail')}</span>}
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="c-notes">{t('edit_dialog.notes_label')}</Label>
                            <Textarea id="c-notes" value={editNotes} onChange={e => setEditNotes(e.target.value)} rows={4} />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setIsEditOpen(false)}>{t('edit_dialog.cancel_btn')}</Button>
                        <Button onClick={handleSave} disabled={isSaving}>
                            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                            {t('edit_dialog.save_btn')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation */}
            <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('delete_dialog.title')}</DialogTitle>
                        <DialogDescription dangerouslySetInnerHTML={{ __html: t.raw('delete_dialog.description').replace('{name}', selectedContact?.name || '') }} />
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDeleteOpen(false)}>{t('delete_dialog.cancel_btn')}</Button>
                        <Button variant="destructive" onClick={handleConfirmDelete} disabled={isSaving}>
                            {isSaving ? t('delete_dialog.deleting_btn') : t('delete_dialog.confirm_btn')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            {/* Add Contact Dialog */}
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>{t('add_dialog.title') || 'Add New Contact'}</DialogTitle>
                        <DialogDescription>{t('add_dialog.description') || 'Enter details to create a new contact.'}</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="add-name">{t('edit_dialog.name_label') || 'Name'} <span className="text-red-500">*</span></Label>
                            <Input id="add-name" value={addName} onChange={e => setAddName(e.target.value)} placeholder="John Doe" />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="add-phone">{t('edit_dialog.phone_label') || 'Phone Number'} <span className="text-red-500">*</span></Label>
                            <Input id="add-phone" value={addPhone} onChange={e => setAddPhone(e.target.value)} placeholder="1234567890" />
                        </div>

                        {teamData?.evolutionInstances?.length > 1 && (
                            <div className="grid gap-2">
                                <Label>{t('edit_dialog.instance_label') || 'Instance'}</Label>
                                <Select value={addInstanceId} onValueChange={setAddInstanceId}>
                                    <SelectTrigger><SelectValue placeholder="Select Instance" /></SelectTrigger>
                                    <SelectContent>
                                        {teamData.evolutionInstances.map((inst: any) => (
                                            <SelectItem key={inst.id} value={inst.id.toString()}>{inst.instanceName}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="add-notes">{t('edit_dialog.notes_label')}</Label>
                            <Textarea id="add-notes" value={addNotes} onChange={e => setAddNotes(e.target.value)} rows={3} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setIsAddOpen(false)}>{t('edit_dialog.cancel_btn')}</Button>
                        <Button onClick={handleAddContact} disabled={isSaving}>
                            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                            {t('edit_dialog.save_btn') || 'Save'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Import Dialog */}
            <Dialog open={isImportOpen} onOpenChange={setIsImportOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>Import Contacts</DialogTitle>
                        <DialogDescription>Upload a CSV or Excel file to bulk import contacts. Check the template for the required columns (Name, Phone, Tags).</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="flex justify-start gap-2">
                            <Button variant="outline" onClick={handleDownloadTemplate} size="sm">
                                <Download className="h-4 w-4 mr-2" /> CSV Template
                            </Button>
                            <Button variant="outline" onClick={handleDownloadExcelTemplate} size="sm">
                                <Download className="h-4 w-4 mr-2" /> Excel Template
                            </Button>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="csv-upload">CSV or Excel File</Label>
                            <Input
                                id="csv-upload"
                                type="file"
                                accept=".csv, .xlsx, .xls"
                                ref={fileInputRef}
                                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setIsImportOpen(false)}>{t('edit_dialog.cancel_btn') || 'Cancel'}</Button>
                        <Button onClick={handleImportContacts} disabled={isSaving || !importFile}>
                            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                            Import
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Add Tag Dialog */}
            <Dialog open={isAddTagOpen} onOpenChange={setIsAddTagOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle>Add New Tag</DialogTitle>
                        <DialogDescription>Create a new tag to organize your contacts.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="tag-name">Tag Name <span className="text-red-500">*</span></Label>
                            <Input id="tag-name" value={newTagName} onChange={e => setNewTagName(e.target.value)} placeholder="e.g. VIP Customer" />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="tag-color">Color</Label>
                            <Select value={newTagColor} onValueChange={setNewTagColor}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select Color" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="gray">Gray</SelectItem>
                                    <SelectItem value="red">Red</SelectItem>
                                    <SelectItem value="green">Green</SelectItem>
                                    <SelectItem value="blue">Blue</SelectItem>
                                    <SelectItem value="yellow">Yellow</SelectItem>
                                    <SelectItem value="purple">Purple</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setIsAddTagOpen(false)}>{t('edit_dialog.cancel_btn') || 'Cancel'}</Button>
                        <Button onClick={handleAddTag} disabled={isSaving || !newTagName.trim()}>
                            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                            Save Tag
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Bulk Delete by Tag Dialog */}
            <Dialog open={isBulkDeleteTagOpen} onOpenChange={setIsBulkDeleteTagOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle>Bulk Delete by Tag</DialogTitle>
                        <DialogDescription>Select a tag to delete all contacts associated with it.</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label>Select Tag <span className="text-red-500">*</span></Label>
                            <Select value={bulkDeleteTagId} onValueChange={setBulkDeleteTagId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a tag" />
                                </SelectTrigger>
                                <SelectContent>
                                    {allTags?.map((tag: any) => (
                                        <SelectItem key={tag.id} value={tag.id.toString()}>{tag.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setIsBulkDeleteTagOpen(false)}>{t('edit_dialog.cancel_btn') || 'Cancel'}</Button>
                        <Button variant="destructive" onClick={handleConfirmBulkDeleteTag} disabled={isSaving || !bulkDeleteTagId}>
                            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4 mr-2" />}
                            Delete Contacts
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}