'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import useSWR, { useSWRConfig } from 'swr';
import useSWRInfinite from 'swr/infinite';
import PusherClient from 'pusher-js';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import {
  Search,
  PlusCircle,
  MoreVertical,
  XCircle,
  Trash2,
  X,
  Bell,
  BellRing,
  BellOff,
  Info,
  CheckCircle2
} from 'lucide-react';
import { toast } from 'sonner';

import { ChatListItem, ChatListSkeleton, Chat } from '@/components/dashboard/ChatListItem';
import { ChatFilters } from '@/components/dashboard/ChatFilters';
import { NewChatDialog } from '@/components/dashboard/NewChatDialog';
import { cn } from '@/lib/utils';

type InstanceData = {
  dbId: number;
  instanceName: string;
  integration: 'WHATSAPP-BAILEYS' | 'WHATSAPP-BUSINESS';
};

type TeamData = { id: number; };

type ChatListUpdatePayload = Partial<Omit<Chat, 'id' | 'teamId'>> & {
  remoteJid: string;
  id?: number;
};

type FilterState = {
  funnelStageId: number | null;
  tagId: number | null;
  agentId: number | null;
  instanceId: number | null;
};

type SystemAlertData = {
  type: 'permission' | 'warning' | 'info';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

const SOUNDS = [
  { id: 'sound1', name: 'Pop', src: '/sounds/notification_1.mp3' },
  { id: 'sound2', name: 'Ding', src: '/sounds/notification_2.mp3' },
  { id: 'sound3', name: 'Chime', src: '/sounds/notification_3.mp3' },
  { id: 'sound4', name: 'Ping', src: '/sounds/notification_4.mp3' },
  { id: 'sound5', name: 'Glass', src: '/sounds/notification_5.mp3' },
];

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    let err = new Error('An error occurred while fetching the data.');
    try { const data = await res.json(); if (data.error) err.message = data.error; } catch (e) { }
    throw err;
  }
  return res.json();
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const activeChatNumber = pathname.split('/chat/')[1] || null;
  const activeInstanceId = searchParams.get('instanceId');

  const parentRef = useRef<HTMLElement | null>(null);
  const { mutate } = useSWRConfig();

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery), 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const [activeTab, setActiveTab] = useState('all');
  const [detailedFilters, setDetailedFilters] = useState<FilterState>({
    funnelStageId: null,
    tagId: null,
    agentId: null,
    instanceId: null,
  });

  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedChats, setSelectedChats] = useState<Set<number>>(new Set());
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedSound, setSelectedSound] = useState('sound1');
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default');
  const [systemAlert, setSystemAlert] = useState<SystemAlertData | null>(null);

  const { data: teamData } = useSWR<TeamData>('/api/team', fetcher);
  const teamId = teamData?.id;

  const getKey = (pageIndex: number, previousPageData: any) => {
    if (previousPageData && !previousPageData.nextCursor) return null; // Reached the end

    const params = new URLSearchParams();
    params.set('page', (pageIndex + 1).toString());
    params.set('limit', '50');

    if (debouncedSearchQuery) params.set('q', debouncedSearchQuery);
    if (activeTab === 'unread') params.set('tab', 'unread');
    if (detailedFilters.funnelStageId) params.set('funnelStageId', detailedFilters.funnelStageId.toString());
    if (detailedFilters.agentId) params.set('agentId', detailedFilters.agentId.toString());
    if (detailedFilters.tagId) params.set('tagId', detailedFilters.tagId.toString());
    if (detailedFilters.instanceId) params.set('instanceId', detailedFilters.instanceId.toString());

    return `/api/chats?${params.toString()}`;
  };

  const { data: infiniteData, size, setSize, error, isLoading, mutate: mutateInfinite } = useSWRInfinite(getKey, fetcher);

  const chats: Chat[] = useMemo(() => {
    if (!infiniteData) return [];
    return infiniteData.flatMap(page => page.chats || []);
  }, [infiniteData]);

  const isLoadingMore = isLoading || (size > 0 && infiniteData && typeof infiniteData[size - 1] === 'undefined');
  const isEmpty = infiniteData?.[0]?.chats?.length === 0;
  const isReachingEnd = isEmpty || (infiniteData && infiniteData[infiniteData.length - 1]?.nextCursor === null);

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

  const { data: instances } = useSWR<InstanceData[]>('/api/instance/details', fetcher);

  useEffect(() => {
    const storedSoundEnabled = localStorage.getItem('soundEnabled');
    const storedSelectedSound = localStorage.getItem('selectedSound');

    if (storedSoundEnabled !== null) setSoundEnabled(storedSoundEnabled === 'true');
    if (storedSelectedSound) setSelectedSound(storedSelectedSound);

    if ('Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (notificationPermission === 'default' || notificationPermission === 'denied') {
      setSystemAlert({
        type: 'permission',
        message: 'Enable desktop notifications to receive message alerts.',
        actionLabel: 'Enable',
        onAction: requestNotificationPermission
      });
    } else {
      setSystemAlert(prev => prev?.type === 'permission' ? null : prev);
    }
  }, [notificationPermission]);

  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      toast.error("Browser does not support notifications");
      return;
    }

    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);

    if (permission === 'granted') {
      setSystemAlert(null);
      new Notification("Notifications Enabled", { body: "You will now receive alerts for new messages." });
    } else if (permission === 'denied') {
      toast.error("Permission denied. Please enable in browser settings.");
    }
  };

  const playNotificationSound = (soundId?: string) => {
    if (!soundEnabled && !soundId) return;

    const idToPlay = soundId || selectedSound;
    const soundData = SOUNDS.find(s => s.id === idToPlay);

    if (soundData) {
      try {
        const audio = new Audio(soundData.src);
        audio.volume = 0.5;
        audio.currentTime = 0;
        const playPromise = audio.play();

        if (playPromise !== undefined) {
          playPromise.catch(error => {
            console.error("Audio playback error:", error);
            if (error.name === 'NotSupportedError') {
              toast.error("Audio format not supported or file not found.");
            }
          });
        }
      } catch (e) {
        console.error("Failed to initialize audio:", e);
      }
    }
  };

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_PUSHER_KEY || !process.env.NEXT_PUBLIC_PUSHER_CLUSTER || !teamId) {
      return;
    }

    const pusherClient = new PusherClient(process.env.NEXT_PUBLIC_PUSHER_KEY, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER,
    });
    const channelName = `team-${teamId}`;
    const channel = pusherClient.subscribe(channelName);

    const sortChats = (chatList: Chat[]) => {
      return [...chatList].sort((a, b) => {
        const timeA = a.lastMessageTimestamp ? new Date(a.lastMessageTimestamp).getTime() : 0;
        const timeB = b.lastMessageTimestamp ? new Date(b.lastMessageTimestamp).getTime() : 0;
        return timeB - timeA;
      });
    };

    channel.bind('chat-list-update', (updateData: ChatListUpdatePayload) => {
      if (updateData.lastMessageFromMe === false) {
        playNotificationSound();
      }

      mutateInfinite(async (currentPages: any[] | undefined) => {
        if (!currentPages || currentPages.length === 0) return currentPages;

        const allChats = currentPages.flatMap(page => page.chats || []);

        const existingIndex = allChats.findIndex(c => {
          if (updateData.id && c.id === updateData.id) return true;
          return c.remoteJid === updateData.remoteJid && (!updateData.instanceId || c.instanceId === updateData.instanceId);
        });

        let updatedList: Chat[];

        if (existingIndex > -1) {
          const updatedChat = { ...allChats[existingIndex], ...updateData };
          updatedList = [...allChats];
          updatedList[existingIndex] = updatedChat as Chat;
        } else {
          const newChat = {
            id: updateData.id || Date.now(),
            teamId: teamId,
            name: updateData.remoteJid.split('@')[0],
            unreadCount: 1,
            ...updateData
          } as Chat;
          updatedList = [newChat, ...allChats];
        }

        const sortedList = sortChats(updatedList);

        // Reconstruct the pages
        const newPages = [];
        let currentIndex = 0;

        for (let i = 0; i < currentPages.length; i++) {
          const pageSize = currentPages[i].chats.length;
          // if we added a new chat, the first page might have 51 items now, that's fine for SWR cache until reload
          const pageChats = i === 0 && existingIndex === -1 ? sortedList.slice(0, pageSize + 1) : sortedList.slice(currentIndex, currentIndex + pageSize);

          newPages.push({
            ...currentPages[i],
            chats: pageChats
          });
          currentIndex += pageChats.length;
        }

        return newPages;
      }, { revalidate: false });
    });

    return () => {
      pusherClient.unsubscribe(channelName);
      pusherClient.disconnect();
    };
  }, [teamId, mutateInfinite, soundEnabled, selectedSound, notificationPermission]);

  // Valid chats is now just chats since backend does the filtering
  const validChats = chats;

  const rowVirtualizer = useVirtualizer({
    count: validChats.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 90,
    measureElement: (element) => (element as HTMLElement).offsetHeight,
    overscan: 5,
  });

  const handleSelectChat = (chatId: number) => {
    const newSelected = new Set(selectedChats);
    if (newSelected.has(chatId)) {
      newSelected.delete(chatId);
    } else {
      newSelected.add(chatId);
    }
    setSelectedChats(newSelected);

    if (!isSelectionMode && newSelected.size > 0) {
      setIsSelectionMode(true);
    }
  };

  const toggleSelectionMode = () => {
    if (isSelectionMode) {
      setSelectedChats(new Set());
      setIsSelectionMode(false);
    } else {
      setIsSelectionMode(true);
    }
  };

  const handleDeleteChats = async () => {
    setIsDeleting(true);
    const previousChats = chats;

    mutateInfinite(
      (currentPages: any[] | undefined) => {
        if (!currentPages) return currentPages;
        return currentPages.map(page => ({
          ...page,
          chats: page.chats.filter((chat: Chat) => !selectedChats.has(chat.id))
        }));
      },
      { revalidate: false }
    );

    try {
      const response = await fetch('/api/chats/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatIds: Array.from(selectedChats) }),
      });

      if (!response.ok) throw new Error('Failed to delete chats');

      toast.success('Chats deleted successfully');

      const currentChat = chats?.find(c => c.remoteJid.includes(activeChatNumber || ''));
      if (currentChat && selectedChats.has(currentChat.id)) {
        router.push('/whatsapp');
      }

      setSelectedChats(new Set());
      setIsSelectionMode(false);
      setIsDeleteDialogOpen(false);
    } catch (error) {
      toast.error('Error deleting chats');
      mutateInfinite();
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSoundToggle = (checked: boolean) => {
    setSoundEnabled(checked);
    localStorage.setItem('soundEnabled', String(checked));
  };

  const handleSoundChange = (value: string) => {
    setSelectedSound(value);
    localStorage.setItem('selectedSound', value);
    playNotificationSound(value);
  };

  const renderChatList = () => {
    if (isLoading) return <ChatListSkeleton />;
    if (error) return <div className="p-4 text-center text-destructive text-sm">Error loading chats.</div>;
    if (!validChats || validChats.length === 0) {
      if (searchQuery || activeTab === 'unread' || detailedFilters.funnelStageId || detailedFilters.instanceId) {
        return <div className="p-8 text-center text-muted-foreground text-sm">No chats found.</div>;
      }
      return <div className="p-8 text-center text-muted-foreground text-sm">No chats started.</div>;
    }

    return (
      <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, width: '100%', position: 'relative' }}>
        {rowVirtualizer.getVirtualItems().map((virtualItem) => {
          const chat = validChats[virtualItem.index];
          if (!chat) return null;
          const chatNumber = chat.remoteJid.split('@')[0];

          const isActive = chatNumber === activeChatNumber &&
            (!activeInstanceId || chat.instanceId === parseInt(activeInstanceId));

          return (
            <div
              key={chat.id}
              data-index={virtualItem.index}
              ref={rowVirtualizer.measureElement}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${virtualItem.start}px)`,
              }}
            >
              <ChatListItem
                chat={chat}
                isActive={isActive}
                instances={Array.isArray(instances) ? instances : []}
                isSelectionMode={isSelectionMode}
                isSelected={selectedChats.has(chat.id)}
                onSelect={handleSelectChat}
              />
            </div>
          );
        })}
        <div ref={observerTarget} style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          transform: `translateY(${rowVirtualizer.getTotalSize()}px)`,
          height: '50px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          {isLoadingMore && <div className="text-sm text-muted-foreground py-4 text-center w-full">Loading more...</div>}
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full bg-chat-bg text-chat-text overflow-hidden relative transition-colors duration-300">
      <aside className={cn(
        "w-[280px] min-w-[280px] flex-col bg-chat-sidebar border-r border-chat-border z-10 transition-all duration-300",
        activeChatNumber ? "hidden md:flex" : "flex"
      )}>
        <header className="flex items-center justify-between px-5 gap-3 h-[60px] border-b border-chat-border bg-chat-sidebar shrink-0">
          <div className="flex items-center gap-2">
            {isSelectionMode ? (
              <div className="flex items-center gap-2 animate-in slide-in-from-left-2 fade-in duration-200">
                <Button variant="ghost" size="icon" className="h-[32px] w-[32px] rounded-lg text-chat-text-secondary hover:bg-primary/10 hover:text-primary transition-colors" onClick={toggleSelectionMode}>
                  <X className="h-4 w-4" />
                </Button>
                <span className="text-sm font-medium text-primary">{selectedChats.size} selected</span>
              </div>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-[32px] w-[32px] rounded-lg text-chat-text-secondary hover:bg-primary/10 hover:text-primary transition-colors relative">
                    {notificationPermission === 'granted' && soundEnabled ? (
                      <Bell className="h-4 w-4" />
                    ) : (
                      <BellOff className="h-4 w-4 text-chat-text-tertiary" />
                    )}
                    {notificationPermission !== 'granted' && (
                      <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-destructive" />
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-64" align="start">
                  <DropdownMenuLabel>Notifications</DropdownMenuLabel>
                  <DropdownMenuSeparator />

                  {notificationPermission !== 'granted' && (
                    <>
                      <DropdownMenuItem onClick={requestNotificationPermission} className="text-destructive focus:text-destructive cursor-pointer">
                        <BellRing className="mr-2 h-4 w-4" />
                        Allow Notifications
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}

                  <DropdownMenuCheckboxItem
                    checked={soundEnabled}
                    onCheckedChange={handleSoundToggle}
                  >
                    Enable Sound
                  </DropdownMenuCheckboxItem>

                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">Alert Tone</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={selectedSound} onValueChange={handleSoundChange}>
                    {SOUNDS.map(sound => (
                      <DropdownMenuRadioItem key={sound.id} value={sound.id} className="cursor-pointer">
                        {sound.name}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          <div className="flex items-center gap-1">
            {isSelectionMode ? (
              <Button
                variant="ghost"
                size="icon"
                className="h-[32px] w-[32px] rounded-lg text-destructive hover:bg-destructive/10"
                disabled={selectedChats.size === 0}
                onClick={() => setIsDeleteDialogOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="icon" className="h-[32px] w-[32px] rounded-lg text-chat-text-secondary hover:bg-primary/10 hover:text-primary transition-colors" onClick={() => setIsNewChatOpen(true)}>
                  <PlusCircle className="h-4 w-4" />
                </Button>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-[32px] w-[32px] rounded-lg text-chat-text-secondary hover:bg-primary/10 hover:text-primary transition-colors">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-40 p-1" align="end">
                    <Button
                      variant="ghost"
                      className="w-full justify-start text-sm h-8 px-2"
                      onClick={toggleSelectionMode}
                    >
                      <CheckCircle2 className="h-4 w-4 mr-2" /> Select Chats
                    </Button>
                  </PopoverContent>
                </Popover>
              </>
            )}
          </div>
        </header>

        {systemAlert && (
          <div className="flex items-center justify-between px-4 py-3 mx-4 mt-4 rounded-lg bg-primary/10 border-b border-primary/20 text-primary shadow-sm text-[13px] animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2 overflow-hidden">
              {systemAlert.type === 'permission' ? <BellOff className="h-4 w-4 shrink-0" /> : <Info className="h-4 w-4 shrink-0" />}
              <span className="font-semibold truncate">{systemAlert.message}</span>
            </div>
            <div className="flex items-center shrink-0">
              {systemAlert.actionLabel && systemAlert.onAction && (
                <button
                  onClick={systemAlert.onAction}
                  className="font-bold underline ml-3 whitespace-nowrap text-[11px] uppercase tracking-wider hover:opacity-80"
                >
                  {systemAlert.actionLabel}
                </button>
              )}
              <button onClick={() => setSystemAlert(null)} className="ml-3 hover:opacity-70 text-primary">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <div className="p-4 border-b border-transparent bg-chat-sidebar relative z-10 transition-colors duration-300">
          <div className="relative group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-chat-text-tertiary group-focus-within:text-primary transition-colors" />
            <Input
              placeholder="Search conversations..."
              className="pl-11 bg-chat-bg border-transparent hover:border-chat-border focus:bg-chat-sidebar rounded-full h-11 focus-visible:ring-1 focus-visible:ring-primary/50 focus-visible:border-primary transition-all duration-300 shadow-none"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              >
                <XCircle className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <ChatFilters
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          filters={detailedFilters}
          setFilters={setDetailedFilters}
          instances={Array.isArray(instances) ? instances : []}
        />

        <nav
          ref={parentRef}
          className="flex-1 overflow-y-auto relative bg-chat-sidebar px-2 pt-2 custom-scrollbar"
          style={{ maskImage: "linear-gradient(to bottom, transparent, black 12px, black calc(100% - 12px), transparent)" }}
        >
          {renderChatList()}
        </nav>
      </aside>

      <main className={cn(
        "flex-1 flex-col h-full overflow-hidden",
        !activeChatNumber ? "hidden md:flex" : "flex"
      )}>
        {children}
      </main>

      <NewChatDialog
        isOpen={isNewChatOpen}
        onClose={() => setIsNewChatOpen(false)}
        instances={Array.isArray(instances) ? instances : []}
      />

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Chats?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete {selectedChats.size} chat(s) and their history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} disabled={isDeleting}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteChats} disabled={isDeleting}>
              {isDeleting ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}