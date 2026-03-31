import React, { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Search, X, Check, Loader2, Zap, ZapOff, Bot, BotOff, ArrowLeft } from 'lucide-react';
import { ChatDetails } from './types';
import { ServiceWindowTimer } from './ServiceWindowTimer';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import useSWR, { useSWRConfig } from 'swr';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/routing';

interface ChatHeaderProps {
  chatDetails: ChatDetails;
  showSearch: boolean;
  setShowSearch: (show: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    let err = new Error('An error occurred while fetching the data.');
    try { const data = await res.json(); if (data.error) err.message = data.error; } catch (e) { }
    throw err;
  }
  return res.json();
};

export function ChatHeader({ chatDetails, showSearch, setShowSearch, searchQuery, setSearchQuery }: ChatHeaderProps) {
  const t = useTranslations('Chat');
  const router = useRouter();
  const isWaba = chatDetails.integration === 'WHATSAPP-BUSINESS';
  const { mutate } = useSWRConfig();
  const [isClosing, setIsClosing] = useState(false);
  const [isTogglingAi, setIsTogglingAi] = useState(false);

  const { data: chats } = useSWR<any[]>('/api/chats', null);
  const activeChat = chats?.find(c => c.remoteJid === chatDetails.remoteJid);

  const { data: sessionData, mutate: mutateSession } = useSWR<{ hasActiveSession: boolean }>(
    activeChat?.id ? `/api/chats/${activeChat.id}/session` : null,
    fetcher
  );

  const { data: aiData, mutate: mutateAi } = useSWR<{ isActive: boolean }>(
    activeChat?.id ? `/api/chats/${activeChat.id}/ai-status` : null,
    fetcher
  );

  const handleEndChat = async () => {
    if (!activeChat?.id) return;
    setIsClosing(true);
    try {
      const res = await fetch(`/api/chats/${activeChat.id}/close`, { method: 'POST' });
      if (!res.ok) throw new Error();
      toast.success(t('chat_ended_success_toast'));
      mutate('/api/chats');
      mutateSession();
    } catch (e) {
      toast.error(t('failed_to_end_chat_toast'));
    } finally {
      setIsClosing(false);
    }
  };

  const handleToggleAi = async () => {
    if (!activeChat?.id) return;
    setIsTogglingAi(true);
    const newStatus = aiData?.isActive ? 'paused' : 'active';
    try {
      const res = await fetch(`/api/chats/${activeChat.id}/ai-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (!res.ok) throw new Error();
      mutateAi();
      toast.success(newStatus === 'active' ? t('ai_activated_toast') : t('ai_paused_toast'));
    } catch (e) {
      toast.error(t('failed_to_toggle_ai_toast'));
    } finally {
      setIsTogglingAi(false);
    }
  };

  return (
    <header className="flex items-center justify-between px-5 border-b border-chat-border bg-chat-sidebar z-30 shrink-0 h-[60px] relative transition-colors duration-300">
      <div className="flex items-center gap-2 md:gap-3">
        <Button variant="ghost" size="icon" className="md:hidden shrink-0 -ml-2 mr-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100" onClick={() => router.push('/whatsapp')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>

        <div className="relative">
          <Avatar className="h-9 w-9 border border-chat-border shadow-sm">
            <AvatarImage src={chatDetails?.profilePicUrl || undefined} alt={chatDetails?.name ?? undefined} className="object-cover" />
            <AvatarFallback className="bg-primary/20 text-primary font-semibold text-[13px]">{chatDetails?.name?.substring(0, 2).toUpperCase() || '?'}</AvatarFallback>
          </Avatar>
          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-primary border-2 border-chat-sidebar z-10 shadow-sm hidden md:block"></span>
        </div>

        <div className="flex flex-col ml-2">
          <span className="font-semibold truncate text-[14px] leading-tight text-chat-text">{chatDetails?.name || t('loading_chat_name')}</span>
          <span className="text-[11px] text-chat-text-tertiary mt-0.5">{chatDetails.remoteJid ? `+${chatDetails.remoteJid.split('@')[0]}` : ''}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isWaba && chatDetails.lastCustomerInteraction && (
          <ServiceWindowTimer lastInteraction={chatDetails.lastCustomerInteraction} />
        )}

        {/* AI Toggle Button */}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={`h-[32px] w-[32px] rounded-lg transition-colors ${aiData?.isActive
                  ? 'text-purple-600 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/20'
                  : 'text-chat-text-secondary hover:bg-primary/10 hover:text-primary'}`}
                onClick={handleToggleAi}
                disabled={isTogglingAi || !activeChat}
              >
                {isTogglingAi ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                  aiData?.isActive ? <Bot className="h-4 w-4" /> : <BotOff className="h-4 w-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{aiData?.isActive ? t('disable_ai_agent_tooltip') : t('enable_ai_agent_tooltip')}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {/* Automation Toggle Button */}
        {sessionData?.hasActiveSession ? (
          <AlertDialog>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-[32px] w-[32px] rounded-lg text-green-600 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-900/20 transition-colors"
                      disabled={isClosing || !activeChat}
                    >
                      {isClosing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                    </Button>
                  </AlertDialogTrigger>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{t('end_automation_session_tooltip')}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t('end_automation_dialog_title')}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t('end_automation_dialog_desc')}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t('cancel_btn')}</AlertDialogCancel>
                <AlertDialogAction onClick={handleEndChat} className="bg-green-600 hover:bg-green-700">{t('confirm_btn')}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground opacity-50 cursor-not-allowed"
                  disabled
                >
                  <ZapOff className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t('no_active_automation_tooltip')}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}

        {showSearch ? (
          <div className="flex items-center bg-chat-bg rounded-[8px] px-3 py-1.5 animate-in slide-in-from-right-5 border border-chat-border focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/50 transition-all h-[36px]">
            <Search className="h-3.5 w-3.5 text-primary mr-2 shrink-0" />
            <input
              autoFocus
              type="text"
              placeholder={t('search_placeholder')}
              className="bg-transparent border-none focus:outline-none text-[13px] text-chat-text w-24 md:w-48 placeholder:text-chat-text-tertiary"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button onClick={() => { setShowSearch(false); setSearchQuery(''); }} className="ml-1 text-chat-text-tertiary hover:text-chat-text shrink-0">
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Button variant="ghost" size="icon" onClick={() => setShowSearch(true)} className="h-[32px] w-[32px] rounded-lg text-chat-text-secondary hover:bg-primary/10 hover:text-primary transition-colors">
            <Search className="h-4 w-4" />
          </Button>
        )}
      </div>
    </header>
  );
}