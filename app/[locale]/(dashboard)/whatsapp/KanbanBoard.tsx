'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import useSWR, { useSWRConfig } from 'swr';
import { useRouter } from 'next/navigation';
import {
    Plus, MoreHorizontal, Loader2,
    Pencil, Trash2, Clock, ChevronLeft, ChevronRight, MessageCircle
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import EmojiPicker from 'emoji-picker-react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

type FunnelStage = {
    id: number;
    name: string;
    emoji: string;
    order: number;
};

type ChatCard = {
    id: number;
    remoteJid: string;
    name: string;
    profilePicUrl?: string;
    contactId: number;
    funnelStageId: number | null;
    lastMessageText: string;
    unreadCount: number;
    updatedAt: string;
    showTimeInStage: boolean;
    instanceId?: number;
};

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) {
        let err = new Error('An error occurred while fetching the data.');
        try { const data = await res.json(); if (data.error) err.message = data.error; } catch (e) { }
        throw err;
    }
    return res.json();
};

function getDaysInStage(dateString: string) {
    if (!dateString) return 0;
    const updated = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - updated.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
}

const boardVariants = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: { staggerChildren: 0.1 }
    }
};

const columnVariants = {
    hidden: { opacity: 0, y: 20 },
    show: {
        opacity: 1,
        y: 0,
        transition: { type: "spring", stiffness: 300, damping: 25 }
    }
};

const cardVariants = {
    hidden: { opacity: 0, scale: 0.95 },
    show: {
        opacity: 1,
        scale: 1,
        transition: { type: "spring", stiffness: 400, damping: 30 }
    }
};

export default function KanbanBoard() {
    const t = useTranslations('Dashboard');
    const { data: stagesData, isLoading: loadingStages, mutate: mutateStages } = useSWR<FunnelStage[]>('/api/funnel-stages', fetcher);
    const { data: chats, isLoading: loadingChats, mutate: mutateChats } = useSWR<any[]>('/api/chats?limit=1000', fetcher);
    const { mutate: globalMutate } = useSWRConfig();

    const [stages, setStages] = useState<FunnelStage[]>([]);
    const [columns, setColumns] = useState<Record<string, ChatCard[]>>({});

    const [isNewStageOpen, setIsNewStageOpen] = useState(false);
    const [newStageName, setNewStageName] = useState('');
    const [newStageEmoji, setNewStageEmoji] = useState('📌');
    const [isProcessing, setIsProcessing] = useState(false);
    const [editingStage, setEditingStage] = useState<FunnelStage | null>(null);

    const scrollContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (stagesData) {
            if (Array.isArray(stagesData)) {
                setStages([...stagesData].sort((a, b) => (a.order || 0) - (b.order || 0)));
            }
        }
    }, [stagesData]);

    useEffect(() => {
        if (stages.length > 0 && chats) {
            const newCols: Record<string, ChatCard[]> = {};
            stages.forEach(s => newCols[s.id] = []);
            newCols['unassigned'] = [];

            chats.forEach(chat => {
                const card: ChatCard = {
                    id: chat.id,
                    remoteJid: chat.remoteJid,
                    name: chat.contact?.name || chat.name || chat.remoteJid,
                    profilePicUrl: chat.profilePicUrl,
                    contactId: chat.contact?.id,
                    funnelStageId: chat.contact?.funnelStage?.id,
                    lastMessageText: chat.lastMessageText,
                    unreadCount: chat.unreadCount,
                    updatedAt: chat.contact?.updatedAt || new Date().toISOString(),
                    showTimeInStage: chat.contact?.showTimeInStage || false,
                    instanceId: chat.instanceId
                };

                if (chat.contact && chat.contact.funnelStage) {
                    const stageId = chat.contact.funnelStage.id;
                    if (newCols[stageId]) newCols[stageId].push(card);
                    else newCols['unassigned'].push(card);
                } else if (chat.contact) {
                    newCols['unassigned'].push(card);
                }
            });
            setColumns(newCols);
        }
    }, [stages, chats]);

    const onDragEnd = async (result: DropResult) => {
        const { source, destination, type } = result;
        if (!destination) return;
        if (source.droppableId === destination.droppableId && source.index === destination.index) return;

        if (type === 'COLUMN') {
            const newStages = Array.from(stages);
            const [removed] = newStages.splice(source.index, 1);
            newStages.splice(destination.index, 0, removed);
            setStages(newStages);

            const reorderedPayload = newStages.map((s, index) => ({ id: s.id, order: index + 1 }));
            try {
                await fetch('/api/funnel-stages/reorder', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ stages: reorderedPayload })
                });
                globalMutate('/api/funnel-stages');
            } catch (e) {
                toast.error(t('toast_error'));
                mutateStages();
            }
            return;
        }

        const sourceColId = source.droppableId;
        const destColId = destination.droppableId;
        const sourceItems = [...(columns[sourceColId] || [])];
        const destItems = sourceColId === destColId ? sourceItems : [...(columns[destColId] || [])];

        const [movedItem] = sourceItems.splice(source.index, 1);

        if (sourceColId !== destColId) {
            movedItem.updatedAt = new Date().toISOString();
        }

        if (sourceColId === destColId) {
            sourceItems.splice(destination.index, 0, movedItem);
            setColumns({ ...columns, [sourceColId]: sourceItems });
        } else {
            destItems.splice(destination.index, 0, movedItem);
            setColumns({ ...columns, [sourceColId]: sourceItems, [destColId]: destItems });
        }

        try {
            if (!movedItem.contactId) {
                mutateChats(); return;
            }
            const newStageId = destColId === 'unassigned' ? null : parseInt(destColId);
            await fetch(`/api/contacts/${movedItem.contactId}/funnel-stage`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ stageId: newStageId })
            });
            globalMutate('/api/chats');
        } catch (error) {
            toast.error(t('toast_error'));
            mutateChats();
        }
    };

    const handleCreateStage = async () => {
        if (!newStageName.trim()) return;
        setIsProcessing(true);
        try {
            const res = await fetch('/api/funnel-stages', {
                method: 'POST',
                body: JSON.stringify({ name: newStageName, emoji: newStageEmoji })
            });
            if (!res.ok) throw new Error();
            toast.success(t('toast_created'));
            setNewStageName(''); setNewStageEmoji('📌'); setIsNewStageOpen(false);
            mutateStages();
        } catch { toast.error(t('toast_error')); }
        finally { setIsProcessing(false); }
    };

    const handleUpdateStage = async () => {
        if (!editingStage || !editingStage.name.trim()) return;
        setIsProcessing(true);
        try {
            await fetch(`/api/funnel-stages/${editingStage.id}`, {
                method: 'PUT',
                body: JSON.stringify({ name: editingStage.name, emoji: editingStage.emoji })
            });
            toast.success(t('toast_updated'));
            setEditingStage(null);
            mutateStages();
        } catch { toast.error(t('toast_error')); }
        finally { setIsProcessing(false); }
    };

    const handleDeleteStage = async (id: number) => {
        if (!confirm(t('delete_confirm'))) return;
        try {
            await fetch(`/api/funnel-stages/${id}`, { method: 'DELETE' });
            toast.success(t('toast_deleted'));
            mutateStages(); mutateChats();
        } catch { toast.error(t('toast_error')); }
    };

    const handleToggleAlert = async (card: ChatCard) => {
        const newStatus = !card.showTimeInStage;
        const newCols = { ...columns };
        Object.keys(newCols).forEach(key => {
            const idx = newCols[key].findIndex(c => c.id === card.id);
            if (idx !== -1) newCols[key][idx] = { ...newCols[key][idx], showTimeInStage: newStatus };
        });
        setColumns(newCols);

        try {
            await fetch(`/api/contacts/${card.contactId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ showTimeInStage: newStatus })
            });
            globalMutate('/api/chats');
        } catch (e) {
            mutateChats();
        }
    };

    const scrollBoard = (direction: 'left' | 'right') => {
        if (scrollContainerRef.current) {
            const scrollAmount = 340;
            scrollContainerRef.current.scrollBy({
                left: direction === 'left' ? -scrollAmount : scrollAmount,
                behavior: 'smooth'
            });
        }
    };

    if (loadingStages || loadingChats) return <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

    return (
        <div className="flex flex-col h-full overflow-hidden relative">
            <div className="flex justify-between items-center mb-6 px-1 shrink-0">
                <h2 className="text-xl font-bold text-foreground">{t('title')}</h2>
                <Dialog open={isNewStageOpen} onOpenChange={setIsNewStageOpen}>
                    <DialogTrigger asChild>
                        <Button className="bg-primary hover:bg-primary/90 text-primary-foreground">
                            <Plus className="h-4 w-4 mr-2" /> {t('add_stage')}
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader><DialogTitle>{t('new_stage_modal')}</DialogTitle></DialogHeader>
                        <div className="flex gap-2 py-4">
                            <Popover>
                                <PopoverTrigger asChild><Button variant="outline" className="text-xl">{newStageEmoji}</Button></PopoverTrigger>
                                <PopoverContent className="w-full p-0 border-none"><EmojiPicker onEmojiClick={(e) => setNewStageEmoji(e.emoji)} /></PopoverContent>
                            </Popover>
                            <Input placeholder={t('stage_name_placeholder')} value={newStageName} onChange={(e) => setNewStageName(e.target.value)} />
                        </div>
                        <DialogFooter>
                            <Button onClick={handleCreateStage} disabled={isProcessing}>{isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : t('create_btn')}</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            <motion.div
                ref={scrollContainerRef}
                className="flex-1 overflow-x-auto overflow-y-hidden 
                       scrollbar-thin scrollbar-thumb-muted-foreground/30 scrollbar-track-transparent 
                       [&::-webkit-scrollbar]:h-2 
                       [&::-webkit-scrollbar-thumb]:bg-zinc-200 dark:[&::-webkit-scrollbar-thumb]:bg-zinc-800
                       [&::-webkit-scrollbar-thumb]:rounded-full 
                       [&::-webkit-scrollbar-track]:bg-transparent"
                variants={boardVariants}
                initial="hidden"
                animate="show"
            >
                <DragDropContext onDragEnd={onDragEnd}>
                    <Droppable droppableId="board" direction="horizontal" type="COLUMN">
                        {(provided) => (
                            <div className="flex h-full gap-5 pb-4 min-w-max px-2" ref={provided.innerRef} {...provided.droppableProps}>
                                <div
                                    className="flex flex-col w-80 bg-zinc-50/50 dark:bg-zinc-900/40 rounded-[2rem] border border-zinc-200/50 dark:border-zinc-800/50 h-full max-h-full overflow-hidden shadow-sm"
                                >
                                    <div className="p-4 border-b border-zinc-200/50 dark:border-zinc-800/50 bg-white/40 dark:bg-zinc-900/40 backdrop-blur-md flex justify-between items-center sticky top-0 z-10">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-sm shadow-inner">📍</div>
                                            <h3 className="font-bold text-zinc-900 dark:text-zinc-100 text-xs uppercase tracking-widest">{t('unassigned')}</h3>
                                        </div>
                                        <Badge variant="secondary" className="bg-zinc-200/50 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-400 font-bold px-2.5 rounded-full">{columns['unassigned']?.length || 0}</Badge>
                                    </div>
                                    <Droppable droppableId="unassigned" type="CARD">
                                        {(prov, snap) => (
                                            <div {...prov.droppableProps} ref={prov.innerRef} className={cn(
                                                "flex-1 overflow-y-auto p-3 space-y-3 transition-colors duration-200 custom-scrollbar",
                                                snap.isDraggingOver ? 'bg-zinc-100/50 dark:bg-zinc-800/30' : ''
                                            )}>
                                                {(columns['unassigned'] || []).map((card, idx) => (
                                                    <CardItem key={card.id} card={card} index={idx} toggleAlert={handleToggleAlert} t={t} color="zinc" />
                                                ))}
                                                {prov.placeholder}
                                            </div>
                                        )}
                                    </Droppable>
                                </div>

                                {stages.map((stage, index) => {
                                    const colors = ['emerald', 'blue', 'purple', 'pink', 'amber', 'indigo'];
                                    const color = colors[index % colors.length];

                                    return (
                                        <Draggable key={stage.id} draggableId={stage.id.toString()} index={index}>
                                            {(provided) => (
                                                <div
                                                    ref={provided.innerRef}
                                                    {...provided.draggableProps}
                                                    className="flex flex-col w-80 bg-zinc-50/50 dark:bg-zinc-900/40 rounded-[2rem] border border-zinc-200/50 dark:border-zinc-800/50 h-full max-h-full overflow-hidden shadow-sm"
                                                >
                                                    <div {...provided.dragHandleProps} className="p-4 border-b border-zinc-200/50 dark:border-zinc-800/50 bg-white/40 dark:bg-zinc-900/40 backdrop-blur-md flex justify-between items-center sticky top-0 z-10 group cursor-grab active:cursor-grabbing">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-sm shadow-inner">{stage.emoji}</div>
                                                            <h3 className="font-bold text-zinc-900 dark:text-zinc-100 text-xs uppercase tracking-widest">{stage.name}</h3>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <Badge variant="secondary" className="bg-zinc-200/50 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-400 font-bold px-2.5 rounded-full">{columns[stage.id]?.length || 0}</Badge>
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7 rounded-full hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                                                <DropdownMenuContent align="end" className="rounded-2xl shadow-xl border-zinc-200 dark:border-zinc-800">
                                                                    <DropdownMenuItem onClick={() => setEditingStage(stage)} className="rounded-xl"><Pencil className="mr-2 h-4 w-4" /> {t('edit')}</DropdownMenuItem>
                                                                    <DropdownMenuItem onClick={() => handleDeleteStage(stage.id)} className="text-destructive rounded-xl"><Trash2 className="mr-2 h-4 w-4" /> {t('delete')}</DropdownMenuItem>
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        </div>
                                                    </div>
                                                    <Droppable droppableId={stage.id.toString()} type="CARD">
                                                        {(prov, snap) => (
                                                            <div {...prov.droppableProps} ref={prov.innerRef} className={cn(
                                                                "flex-1 overflow-y-auto p-3 space-y-3 transition-colors duration-200 custom-scrollbar",
                                                                snap.isDraggingOver ? 'bg-zinc-100/50 dark:bg-zinc-800/30' : ''
                                                            )}>
                                                                {(columns[stage.id] || []).map((card, idx) => (
                                                                    <CardItem key={card.id} card={card} index={idx} toggleAlert={handleToggleAlert} t={t} color={color} />
                                                                ))}
                                                                {prov.placeholder}
                                                            </div>
                                                        )}
                                                    </Droppable>
                                                </div>
                                            )}
                                        </Draggable>
                                    );
                                })}
                                {provided.placeholder}
                            </div>
                        )}
                    </Droppable>
                </DragDropContext>
            </motion.div>

            <div className="absolute bottom-6 right-6 flex gap-2 z-10">
                <Button variant="outline" size="icon" className="h-10 w-10 rounded-full shadow-md bg-background border-border hover:bg-muted" onClick={() => scrollBoard('left')}>
                    <ChevronLeft className="h-5 w-5 text-muted-foreground" />
                </Button>
                <Button variant="outline" size="icon" className="h-10 w-10 rounded-full shadow-md bg-background border-border hover:bg-muted" onClick={() => scrollBoard('right')}>
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </Button>
            </div>

            {editingStage && (
                <Dialog open={!!editingStage} onOpenChange={(o) => !o && setEditingStage(null)}>
                    <DialogContent>
                        <DialogHeader><DialogTitle>{t('edit_stage_modal')}</DialogTitle></DialogHeader>
                        <div className="flex gap-2 py-4">
                            <Popover>
                                <PopoverTrigger asChild><Button variant="outline" className="text-xl">{editingStage.emoji}</Button></PopoverTrigger>
                                <PopoverContent className="w-full p-0 border-none"><EmojiPicker onEmojiClick={(e) => setEditingStage({ ...editingStage, emoji: e.emoji })} /></PopoverContent>
                            </Popover>
                            <Input value={editingStage.name} onChange={(e) => setEditingStage({ ...editingStage, name: e.target.value })} />
                        </div>
                        <DialogFooter>
                            <Button onClick={handleUpdateStage} disabled={isProcessing}>{isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : t('save_btn')}</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
        </div>
    );
}

function CardItem({ card, index, toggleAlert, t, color }: { card: ChatCard, index: number, toggleAlert: (c: ChatCard) => void, t: any, color: string }) {
    const router = useRouter();
    const daysInStage = getDaysInStage(card.updatedAt);

    const handleOpenChat = () => {
        const chatNumber = card.remoteJid.split('@')[0];
        const query = card.instanceId ? `?instanceId=${card.instanceId}` : '';
        router.push(`/whatsapp/chat/${chatNumber}${query}`);
    };

    const colorClasses: Record<string, string> = {
        emerald: "border-emerald-500/30 hover:border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20",
        blue: "border-blue-500/30 hover:border-blue-500 bg-blue-50/50 dark:bg-blue-950/20",
        purple: "border-purple-500/30 hover:border-purple-500 bg-purple-50/50 dark:bg-purple-950/20",
        pink: "border-pink-500/30 hover:border-pink-500 bg-pink-50/50 dark:bg-pink-950/20",
        amber: "border-amber-500/30 hover:border-amber-500 bg-amber-50/50 dark:bg-amber-950/20",
        zinc: "border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 bg-white/80 dark:bg-zinc-900/80",
    };

    const accentClasses: Record<string, string> = {
        emerald: "bg-emerald-500",
        blue: "bg-blue-500",
        purple: "bg-purple-500",
        pink: "bg-pink-500",
        amber: "bg-amber-500",
        zinc: "bg-zinc-400",
    };

    return (
        <Draggable key={card.id} draggableId={card.id.toString()} index={index}>
            {(provided, snapshot) => (
                <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    {...provided.dragHandleProps}
                    className={cn(
                        "group relative flex flex-col gap-3 p-4 rounded-2xl border transition-all duration-300 backdrop-blur-sm overflow-hidden cursor-pointer",
                        colorClasses[color],
                        snapshot.isDragging ? 'rotate-2 shadow-2xl ring-4 ring-primary/20 z-50' : 'shadow-sm hover:shadow-md'
                    )}
                    style={provided.draggableProps.style}
                    onClick={handleOpenChat}
                >
                    {/* Left accent line */}
                    <div className={cn("absolute left-0 top-0 bottom-0 w-1", accentClasses[color])} />

                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <Avatar className="h-10 w-10 border-2 border-white dark:border-zinc-800 shadow-sm">
                                    <AvatarImage src={card.profilePicUrl || ''} />
                                    <AvatarFallback className="bg-zinc-100 text-zinc-600 font-bold text-xs dark:bg-zinc-800 dark:text-zinc-400">
                                        {card.name.substring(0, 2).toUpperCase()}
                                    </AvatarFallback>
                                </Avatar>
                                {card.unreadCount > 0 && (
                                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center rounded-full border-2 border-white dark:border-zinc-800 animate-pulse">
                                        {card.unreadCount}
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-col">
                                <p className="text-[15px] font-bold text-zinc-900 dark:text-zinc-100 line-clamp-1 tracking-tight leading-none">{card.name}</p>
                                <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest mt-1 opacity-80">{card.remoteJid.split('@')[0]}</p>
                            </div>
                        </div>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full opacity-0 group-hover:opacity-100 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 transition-all">
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="rounded-2xl shadow-xl">
                                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleOpenChat(); }} className="rounded-xl">
                                    <MessageCircle className="mr-2 h-4 w-4" /> {t('open_chat')}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); toggleAlert(card); }} className="rounded-xl">
                                    <Clock className="mr-2 h-4 w-4" /> {card.showTimeInStage ? t('hide_time') : t('view_time')}
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>

                    <div className="bg-zinc-100/40 dark:bg-zinc-800/50 p-3 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50 min-h-[50px] flex items-center">
                        <span className="text-[13px] font-semibold text-zinc-700 dark:text-zinc-300 line-clamp-2 leading-relaxed" title={card.lastMessageText}>
                            {card.lastMessageText ? card.lastMessageText : "..."}
                        </span>
                    </div>

                    <div className="flex justify-between items-center gap-2 mt-1">
                        <div className="flex gap-2">
                            {card.showTimeInStage && (
                                <Badge variant="outline" className="text-[10px] h-6 px-2 gap-1 font-bold bg-white dark:bg-zinc-800/80 border-zinc-200 dark:border-zinc-700 shadow-sm">
                                    <Clock className="w-3 h-3" /> {t('days', { count: daysInStage })}
                                </Badge>
                            )}
                        </div>
                        <div className="flex items-center gap-1.5 bg-zinc-100/50 dark:bg-zinc-800/50 px-2 py-0.5 rounded-full">
                            <span className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-tighter">Updated {new Date(card.updatedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                        </div>
                    </div>
                </div>
            )}
        </Draggable>
    );
}