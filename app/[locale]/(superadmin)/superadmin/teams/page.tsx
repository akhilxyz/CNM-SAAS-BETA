import { getAllTeamsWithUsage, getAllPlans } from '@/lib/db/admin-queries';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Building2, CheckCircle2, Clock, XCircle, Ban, Wifi, Send, BookUser,
} from 'lucide-react';
import TeamsTable from './TeamsTable';

export default async function AdminTeamsPage() {
  const [teams, plans] = await Promise.all([
    getAllTeamsWithUsage(),
    getAllPlans(),
  ]);

  const activeCount = teams.filter(t => t.subscriptionStatus === 'active').length;
  const trialCount = teams.filter(t => t.subscriptionStatus === 'trialing' || (!t.subscriptionStatus && !t.block)).length;
  const expiredCount = teams.filter(t => t.subscriptionStatus && t.subscriptionStatus !== 'active' && t.subscriptionStatus !== 'trialing').length;
  const blockedCount = teams.filter(t => !!t.block).length;
  const totalWA = teams.reduce((s, t) => s + t.instanceCount, 0);
  const totalCampaigns = teams.reduce((s, t) => s + t.campaignCount, 0);
  const totalContacts = teams.reduce((s, t) => s + t.contactCount, 0);

  const summaryStats = [
    { label: 'Total Teams', value: teams.length, icon: Building2, color: 'text-indigo-500', bg: 'bg-indigo-500/10' },
    { label: 'Active', value: activeCount, icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
    { label: 'Trial', value: trialCount, icon: Clock, color: 'text-cyan-500', bg: 'bg-cyan-500/10' },
    { label: 'Expired', value: expiredCount, icon: XCircle, color: 'text-orange-500', bg: 'bg-orange-500/10' },
    { label: 'Blocked', value: blockedCount, icon: Ban, color: 'text-red-500', bg: 'bg-red-500/10' },
    { label: 'WA Instances', value: totalWA, icon: Wifi, color: 'text-green-500', bg: 'bg-green-500/10' },
    { label: 'Total Campaigns', value: totalCampaigns, icon: Send, color: 'text-violet-500', bg: 'bg-violet-500/10' },
    { label: 'Total Contacts', value: totalContacts, icon: BookUser, color: 'text-pink-500', bg: 'bg-pink-500/10' },
  ];

  const planOptions = plans.map(p => ({ id: p.id, name: p.name }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Teams Management</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Create teams, assign plans, control features, and monitor usage across every workspace.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        {summaryStats.map(s => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="border-border/50">
              <CardContent className="pt-4 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className={`rounded-lg p-1.5 shrink-0 ${s.bg}`}>
                    <Icon className={`h-3.5 w-3.5 ${s.color}`} />
                  </div>
                  <div className="min-w-0">
                    <p className={`text-lg font-bold leading-none ${s.color}`}>{s.value.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{s.label}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main table card */}
      <Card className="border-border/50">
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="h-4 w-4 text-cyan-500" />
            All Teams
          </CardTitle>
          <CardDescription>
            Manage plans, features, access control, and usage for every team on the platform.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TeamsTable teams={teams} plans={planOptions} />
        </CardContent>
      </Card>
    </div>
  );
}