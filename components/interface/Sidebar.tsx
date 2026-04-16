'use client';

import { usePathname, useRouter } from '@/i18n/routing';
import { Link } from '@/i18n/routing';
import { useState, useEffect } from 'react';
import {
  MessageSquareText,
  Settings,
  UsersRound,
  Workflow,
  LayoutGrid,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Send,
  Sparkles,
  Database,
  ShoppingBag,
  Route,
  LayoutDashboard,
  Puzzle,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import useSWR, { mutate } from 'swr';
import { signOut } from '@/app/[locale]/(login)/actions';
import { User } from '@/lib/db/schema';
import { cn } from '@/lib/utils';
import { ThemeSwitcher } from '../theme-switcher';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import Logo from './Logo';
import { useTranslations } from 'next-intl';

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    let err = new Error('An error occurred while fetching the data.');
    try { const data = await res.json(); if (data.error) err.message = data.error; } catch (e) { }
    throw err;
  }
  return res.json();
};

export function Sidebar() {
  const t = useTranslations('Sidebar');
  const pathname = usePathname();
  const router = useRouter();
  const { data: user } = useSWR<User>('/api/user', fetcher);
  const { data: team } = useSWR('/api/team', fetcher);
  const [isExpanded, setIsExpanded] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Feature flags from the team plan
  const plan = team?.plan || {};
  const features = {
    isAiEnabled: plan.isAiEnabled || false,
    isFlowBuilderEnabled: plan.isFlowBuilderEnabled || false,
    isCampaignsEnabled: plan.isCampaignsEnabled || false,
    isTemplatesEnabled: plan.isTemplatesEnabled || false,
    isWooCommerceEnabled: plan.isWooCommerceEnabled || false,
    isDripCampaignsEnabled: plan.isDripCampaignsEnabled || false,
  };


  const allNavItems = [
    { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', feature: null },
    { href: '/whatsapp', icon: MessageSquareText, label: t('chats'), feature: null },
    { href: '/automation', icon: Workflow, label: t('automation'), feature: 'isFlowBuilderEnabled' },
    { href: '/settings/ai', icon: Sparkles, label: t('ai_agent'), feature: 'isAiEnabled' },
    { href: '/contacts', icon: UsersRound, label: t('contacts'), feature: null },
    { href: '/templates', icon: LayoutGrid, label: t('templates'), feature: 'isTemplatesEnabled' },
    { href: '/campaigns', icon: Send, label: t('campaigns'), feature: 'isCampaignsEnabled' },
    { href: '/drip-campaigns', icon: Route, label: 'Drip Campaigns', feature: 'isDripCampaignsEnabled', isNew: true },
    { href: '/woocommerce', icon: ShoppingBag, label: 'WooCommerce', feature: 'isWooCommerceEnabled', isNew: true },
    { href: '/plugins', icon: Puzzle, label: 'Plugins', feature: null },
    { href: '/storage', icon: Database, label: t('storage') || 'Storage', feature: null },
  ];

  const navItems = allNavItems.filter(item => {
    if (!item.feature) return true;
    // @ts-ignore
    return features[item.feature] === true;
  });

  async function handleSignOut() {
    await signOut();
    mutate('/api/user');
    router.push('/');
  }

  const toggleSidebar = () => setIsExpanded(!isExpanded);

  return (
    <aside
      className={cn(
        "flex flex-col m-4 rounded-[2rem] bg-white dark:bg-zinc-900 border border-border shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-none transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] z-50 relative",
        isExpanded ? "w-64" : "w-[72px]"
      )}
      style={{ height: 'calc(100vh - 32px)' }}
    >
      <style dangerouslySetInnerHTML={{ __html: '@keyframes sidebar-shimmer { 0% { transform: translateX(-150%); } 100% { transform: translateX(150%); } }' }} />
      <div className="pt-6 pb-2 flex items-center justify-center relative">
        <div className="flex items-center gap-2 overflow-hidden px-2">
          <Logo showName={isExpanded} />
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="absolute -right-3 top-6 h-6 w-6 rounded-full border border-border bg-background shadow-sm hover:bg-muted z-50 hidden md:flex"
          onClick={toggleSidebar}
        >
          {isExpanded ? <ChevronLeft className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </Button>
      </div>

      <nav className="flex-1 flex flex-col gap-2 p-3">
        {navItems.map((item) => {
          const isActive = mounted ? (pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))) : false;
          return (
            <Link
              key={item.href}
              href={item.href}
              suppressHydrationWarning
              className={cn(
                "flex items-center gap-3 transition-all duration-200 group relative",
                isExpanded ? "px-4 py-3 rounded-2xl w-full" : "w-12 h-12 rounded-full mx-auto justify-center",
                isActive
                  ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-white shadow-sm shadow-emerald-500/20"
                  : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
              )}
              title={!isExpanded ? item.label : undefined}
            >
              <item.icon className={cn("shrink-0", isExpanded ? "w-5 h-5" : "w-[22px] h-[22px]", isActive ? "" : "opacity-80 group-hover:opacity-100")} strokeWidth={isActive ? 2 : 1.5} />
              {isExpanded && (
                <div className="flex items-center gap-2 overflow-hidden animate-in fade-in duration-200">
                  <span className="font-medium text-sm whitespace-nowrap">
                    {item.label}
                  </span>
                  {(item as any).isNew && (
                    <span className="relative flex items-center justify-center rounded bg-gradient-to-r from-fuchsia-600 to-purple-600 px-1.5 py-[2px] text-[9px] font-bold uppercase tracking-wider text-white shadow-sm overflow-hidden shrink-0">
                      <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent -translate-x-[150%]" style={{ animation: 'sidebar-shimmer 2.5s infinite' }} />
                      New
                    </span>
                  )}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 pb-6 flex flex-col gap-2 mt-auto">
        <div className={cn("flex flex-col gap-2 relative", isExpanded ? "px-2" : "items-center")}>
          <Button variant="ghost" size="icon" className={cn("rounded-full flex-shrink-0 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all", isExpanded ? "w-full justify-start px-4 h-12 rounded-2xl gap-3" : "w-12 h-12")} asChild>
            <Link href="/settings">
              <Settings className={cn("shrink-0", isExpanded ? "w-5 h-5" : "w-5 h-5")} strokeWidth={1.5} />
              {isExpanded && <span className="font-medium">Settings</span>}
            </Link>
          </Button>

          <ThemeSwitcher className={cn("rounded-full flex-shrink-0 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all", isExpanded ? "w-full justify-start px-4 h-12 rounded-2xl gap-3" : "w-12 h-12")} isExpanded={isExpanded} />

          {mounted && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className={cn(
                  "flex items-center gap-3 rounded-full hover:ring-4 ring-zinc-100 dark:ring-zinc-800 transition-all outline-none mt-2",
                  isExpanded ? "p-1.5 pr-4 w-full" : "w-12 h-12 justify-center p-0"
                )}>
                  <Avatar className={cn("border-2 border-white dark:border-zinc-900 shadow-sm", isExpanded ? "size-9" : "size-10")}>
                    <AvatarImage src="" />
                    <AvatarFallback className="bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400 text-xs font-bold">
                      {user?.name?.substring(0, 2).toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>

                  {isExpanded && (
                    <div className="flex flex-col items-start text-left overflow-hidden animate-in fade-in duration-200">
                      <span className="text-sm font-semibold text-zinc-900 dark:text-white truncate w-full">{user?.name || 'User'}</span>
                    </div>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side={isExpanded ? "top" : "right"} className="w-56 rounded-2xl" sideOffset={16}>
                <form action={handleSignOut} className="w-full">
                  <button type="submit" className="w-full">
                    <DropdownMenuItem className="text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer w-full rounded-xl py-2.5">
                      <LogOut className="mr-2 h-4 w-4" strokeWidth={1.5} />
                      <span className="font-medium">{t('sign_out')}</span>
                    </DropdownMenuItem>
                  </button>
                </form>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </aside>
  );
}