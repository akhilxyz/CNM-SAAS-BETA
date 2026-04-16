import { getUser } from '@/lib/db/queries';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { LayoutDashboard, Users, Building, LogOut, ShieldAlert, CreditCard, Palette, Receipt, Smartphone, Coins, HardDrive, Cloud } from 'lucide-react';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { db } from '@/lib/db/drizzle';
import { offlinePayments, storageRequests, tokenRequests } from '@/lib/db/schema';
import { eq, count } from 'drizzle-orm';

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();

  if (!user || user.role !== 'superadmin') {
    redirect('/dashboard');
  }

  // Pending counts for badges
  const [[pendingPayments], [pendingStorage], [pendingTokens]] = await Promise.all([
    db
      .select({ count: count() })
      .from(offlinePayments)
      .where(eq(offlinePayments.status, 'pending')),
    db
      .select({ count: count() })
      .from(storageRequests)
      .where(eq(storageRequests.status, 'pending')),
    db
      .select({ count: count() })
      .from(tokenRequests)
      .where(eq(tokenRequests.status, 'pending')),
  ]);

  const pendingPaymentsCount = pendingPayments?.count ?? 0;
  const pendingStorageCount = pendingStorage?.count ?? 0;
  const pendingTokensCount = pendingTokens?.count ?? 0;

  return (
    <div className="flex min-h-screen bg-muted/40">
      <aside className="fixed inset-y-0 left-0 z-10 hidden w-64 flex-col border-r bg-background sm:flex">
        <div className="flex h-16 items-center px-6 border-b">
          <ShieldAlert className="h-6 w-6 text-red-600 mr-2" />
          <span className="font-bold">Super Admin</span>
        </div>
        <nav className="flex flex-col gap-2 p-4">
          <Link href="/superadmin" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <LayoutDashboard className="mr-2 h-4 w-4" />
              Overview
            </Button>
          </Link>
          <Link href="/superadmin/users" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <Users className="mr-2 h-4 w-4" />
              Users
            </Button>
          </Link>
          <Link href="/superadmin/teams" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <Building className="mr-2 h-4 w-4" />
              Teams
            </Button>
          </Link>
          <Link href="/superadmin/plans" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <CreditCard className="mr-2 h-4 w-4" />
              Plans
            </Button>
          </Link>
          <Link href="/superadmin/billing" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <Receipt className="mr-2 h-4 w-4" />
              Billing
            </Button>
          </Link>
          <Link href="/superadmin/platform-billing" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <Cloud className="mr-2 h-4 w-4 text-cyan-500" />
              Platform Billing
            </Button>
          </Link>
          <Link href="/superadmin/whatsapp" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <Smartphone className="mr-2 h-4 w-4" />
              WhatsApp API
            </Button>
          </Link>
          <Link href="/superadmin/tokens" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <Coins className="mr-2 h-4 w-4 text-emerald-500" />
              <span className="flex-1 text-left">WA Tokens</span>
              {pendingTokensCount > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-white">
                  {pendingTokensCount}
                </span>
              )}
            </Button>
          </Link>
          <Link href="/superadmin/storage" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <HardDrive className="mr-2 h-4 w-4 text-blue-500" />
              <span className="flex-1 text-left">Storage</span>
              {pendingStorageCount > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-500 px-1 text-[10px] font-bold text-white">
                  {pendingStorageCount}
                </span>
              )}
            </Button>
          </Link>
          <Link href="/superadmin/payments" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <Receipt className="mr-2 h-4 w-4 text-amber-500" />
              <span className="flex-1 text-left">Payments</span>
              {pendingPaymentsCount > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                  {pendingPaymentsCount}
                </span>
              )}
            </Button>
          </Link>
          <Link href="/superadmin/branding" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <Palette className="mr-2 h-4 w-4" />
              Branding
            </Button>
          </Link>
          <Link href="/superadmin/settings" className="cursor-pointer">
            <Button variant="ghost" className="w-full justify-start cursor-pointer">
              <ShieldAlert className="mr-2 h-4 w-4 text-slate-500" />
              Settings
            </Button>
          </Link>
          <div className="mt-auto">
            <form action={async () => {
              'use server';
              const { signOut } = await import('@/app/[locale]/(login)/actions');
              await signOut();
              const { redirect } = await import('next/navigation');
              redirect('/');
            }}>
              <Button variant="outline" className="w-full justify-start" style={{cursor : "pointer"}}>
                <LogOut className="mr-2 h-4 w-4" />
                Exit to App
              </Button>
            </form>
          </div>
        </nav>
      </aside>
      <main className="flex flex-1 flex-col sm:pl-64">
        {/* Top header bar with theme toggle */}
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b bg-background/80 backdrop-blur-sm px-6">
          <p className="text-sm text-muted-foreground">
            Logged in as <span className="font-medium text-foreground">{user.email}</span>
          </p>
          <ThemeSwitcher />
        </header>
        <div className="p-8">
          {children}
        </div>
      </main>
    </div>
  );
}