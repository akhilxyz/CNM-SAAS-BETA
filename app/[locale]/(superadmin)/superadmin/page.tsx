import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { getAdminStats, getRecentActivity, getDailyGrowth, getWeeklyGrowth } from '@/lib/db/admin-queries';
import {
  Users,
  Building2,
  CreditCard,
  Activity,
  Wifi,
  Send,
  GitBranch,
  Bot,
  XCircle,
  TrendingUp,
  Clock,
  CalendarDays,
} from 'lucide-react';
import GrowthChart from '@/components/admin/GrowthChart';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

function getActionIcon(action: string) {
  if (action.includes('SIGN_IN') || action.includes('SIGN_UP')) return '🔐';
  if (action.includes('INSTANCE')) return '📱';
  if (action.includes('TEAM')) return '🏢';
  if (action.includes('CONTACT')) return '👤';
  if (action.includes('ASSIGN')) return '🎯';
  if (action.includes('TAG')) return '🏷️';
  if (action.includes('FUNNEL')) return '🔵';
  return '📋';
}

function timeAgo(date: Date) {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

function formatDailyLabel(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatWeeklyLabel(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default async function AdminDashboardPage() {
  const [stats, logs, daily, weekly] = await Promise.all([
    getAdminStats(),
    getRecentActivity(),
    getDailyGrowth(),
    getWeeklyGrowth(),
  ]);

  // Build chart data
  const allDailyDates = Array.from(new Set([
    ...daily.userGrowth.map(e => e.date ?? ''),
    ...daily.teamGrowth.map(e => e.date ?? ''),
  ])).filter(Boolean).sort();

  const dailyUserMap: Record<string, number> = {};
  daily.userGrowth.forEach(e => { if (e.date) dailyUserMap[e.date] = e.count; });
  const dailyTeamMap: Record<string, number> = {};
  daily.teamGrowth.forEach(e => { if (e.date) dailyTeamMap[e.date] = e.count; });

  const dailyChartData = allDailyDates.map(d => ({
    label: formatDailyLabel(d),
    users: dailyUserMap[d] ?? 0,
    teams: dailyTeamMap[d] ?? 0,
  }));

  const allWeeklyDates = Array.from(new Set([
    ...weekly.userGrowth.map(e => e.week ?? ''),
    ...weekly.teamGrowth.map(e => e.week ?? ''),
  ])).filter(Boolean).sort();

  const weeklyUserMap: Record<string, number> = {};
  weekly.userGrowth.forEach(e => { if (e.week) weeklyUserMap[e.week] = e.count; });
  const weeklyTeamMap: Record<string, number> = {};
  weekly.teamGrowth.forEach(e => { if (e.week) weeklyTeamMap[e.week] = e.count; });

  const weeklyChartData = allWeeklyDates.map(d => ({
    label: formatWeeklyLabel(d),
    users: weeklyUserMap[d] ?? 0,
    teams: weeklyTeamMap[d] ?? 0,
  }));

  const metrics = [
    {
      title: 'Total Users',
      value: stats.users,
      icon: Users,
      color: 'text-indigo-500',
      bg: 'bg-indigo-500/10',
      border: 'border-indigo-500/20',
      description: 'Registered platform users',
    },
    {
      title: 'Total Teams',
      value: stats.teams,
      icon: Building2,
      color: 'text-cyan-500',
      bg: 'bg-cyan-500/10',
      border: 'border-cyan-500/20',
      description: 'Active workspace teams',
    },
    {
      title: 'Active Subscriptions',
      value: stats.activeSubscriptions,
      icon: CreditCard,
      color: 'text-emerald-500',
      bg: 'bg-emerald-500/10',
      border: 'border-emerald-500/20',
      description: 'Currently active plans',
    },
    {
      title: 'Expired Subscriptions',
      value: stats.expiredSubscriptions,
      icon: XCircle,
      color: 'text-red-500',
      bg: 'bg-red-500/10',
      border: 'border-red-500/20',
      description: 'Inactive or expired plans',
    },
    {
      title: 'WhatsApp Instances',
      value: stats.whatsappInstances,
      icon: Wifi,
      color: 'text-green-500',
      bg: 'bg-green-500/10',
      border: 'border-green-500/20',
      description: 'Total connected instances',
    },
    {
      title: 'Campaigns Today',
      value: stats.campaignsSentToday,
      icon: Send,
      color: 'text-orange-500',
      bg: 'bg-orange-500/10',
      border: 'border-orange-500/20',
      description: 'Campaigns created today',
    },
    {
      title: 'Automation Flows',
      value: stats.automationFlows,
      icon: GitBranch,
      color: 'text-purple-500',
      bg: 'bg-purple-500/10',
      border: 'border-purple-500/20',
      description: 'Total automation flows built',
    },
    {
      title: 'AI Conversations',
      value: stats.aiConversations,
      icon: Bot,
      color: 'text-pink-500',
      bg: 'bg-pink-500/10',
      border: 'border-pink-500/20',
      description: 'Total AI-handled messages',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Platform Overview</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Real-time analytics and platform health at a glance
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg px-3 py-2 border">
          <Clock className="h-3.5 w-3.5" />
          Last updated: <span suppressHydrationWarning>{new Date().toLocaleString()}</span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Card
              key={m.title}
              className={`border ${m.border} relative overflow-hidden transition-all hover:shadow-md hover:-translate-y-0.5 duration-200`}
            >
              <div className={`absolute inset-0 opacity-5 ${m.bg}`} />
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 relative">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {m.title}
                </CardTitle>
                <div className={`rounded-lg p-2 ${m.bg}`}>
                  <Icon className={`h-4 w-4 ${m.color}`} />
                </div>
              </CardHeader>
              <CardContent className="relative">
                <div className={`text-3xl font-bold tracking-tight ${m.color}`}>
                  {m.value.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{m.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Quick Stats Summary Row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-border/50 bg-gradient-to-br from-indigo-500/5 to-purple-500/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="rounded-xl bg-indigo-500/10 p-3">
                <GitBranch className="h-6 w-6 text-indigo-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Automation Flows</p>
                <p className="text-2xl font-bold">{stats.automationFlows.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50 bg-gradient-to-br from-pink-500/5 to-rose-500/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="rounded-xl bg-pink-500/10 p-3">
                <Bot className="h-6 w-6 text-pink-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">AI Messages</p>
                <p className="text-2xl font-bold">{stats.aiConversations.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50 bg-gradient-to-br from-green-500/5 to-emerald-500/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="rounded-xl bg-green-500/10 p-3">
                <Wifi className="h-6 w-6 text-green-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">WA Instances</p>
                <p className="text-2xl font-bold">{stats.whatsappInstances.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Growth Chart */}
      <Card className="border-border/50">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-indigo-500" />
                Platform Growth
              </CardTitle>
              <CardDescription className="mt-1">
                User and team registration trends over time
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="daily">
            <TabsList className="mb-4">
              <TabsTrigger value="daily" className="gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Daily (7 days)
              </TabsTrigger>
              <TabsTrigger value="weekly" className="gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                Weekly (8 weeks)
              </TabsTrigger>
            </TabsList>
            <TabsContent value="daily">
              <GrowthChart data={dailyChartData} />
            </TabsContent>
            <TabsContent value="weekly">
              <GrowthChart data={weeklyChartData} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Subscription Breakdown + Activity Logs */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Subscription Breakdown */}
        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-4 w-4 text-emerald-500" />
              Subscription Breakdown
            </CardTitle>
            <CardDescription>Active vs expired plan distribution</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Active */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 inline-block" />
                  Active
                </span>
                <span className="font-semibold text-emerald-500">{stats.activeSubscriptions}</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                  style={{
                    width: stats.activeSubscriptions + stats.expiredSubscriptions > 0
                      ? `${(stats.activeSubscriptions / (stats.activeSubscriptions + stats.expiredSubscriptions)) * 100}%`
                      : '0%'
                  }}
                />
              </div>
            </div>
            {/* Expired */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-red-500 inline-block" />
                  Expired / Inactive
                </span>
                <span className="font-semibold text-red-500">{stats.expiredSubscriptions}</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-red-500 transition-all duration-700"
                  style={{
                    width: stats.activeSubscriptions + stats.expiredSubscriptions > 0
                      ? `${(stats.expiredSubscriptions / (stats.activeSubscriptions + stats.expiredSubscriptions)) * 100}%`
                      : '0%'
                  }}
                />
              </div>
            </div>
            {/* No plan */}
            {(() => {
              const noPlans = stats.teams - stats.activeSubscriptions - stats.expiredSubscriptions;
              if (noPlans <= 0) return null;
              return (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-muted-foreground inline-block" />
                      No Plan
                    </span>
                    <span className="font-semibold text-muted-foreground">{noPlans}</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-muted-foreground/40 transition-all duration-700"
                      style={{ width: `${(noPlans / stats.teams) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })()}

            <div className="pt-2 border-t">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Total Teams</span>
                <span className="font-semibold text-foreground">{stats.teams}</span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>Conversion Rate</span>
                <span className="font-semibold text-emerald-500">
                  {stats.teams > 0
                    ? `${Math.round((stats.activeSubscriptions / stats.teams) * 100)}%`
                    : '0%'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Platform Activity Logs */}
        <Card className="lg:col-span-2 border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-violet-500" />
              Platform Activity Logs
            </CardTitle>
            <CardDescription>Latest 20 user and system actions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1 scrollbar-thin">
              {logs.length === 0 ? (
                <div className="text-center text-muted-foreground text-sm py-8">
                  No activity logs yet
                </div>
              ) : (
                logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-muted/50 transition-colors group"
                  >
                    <span className="text-base mt-0.5 select-none">{getActionIcon(log.action)}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {log.action.replace(/_/g, ' ')}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">{log.user ?? 'System'}</p>
                    </div>
                    <div className="text-xs text-muted-foreground whitespace-nowrap shrink-0 mt-0.5" suppressHydrationWarning>
                      {timeAgo(log.timestamp)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>


    </div>
  );
}