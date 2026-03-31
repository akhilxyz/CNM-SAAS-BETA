import { getAllUsersWithStats } from '@/lib/db/admin-queries';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Users, UserCheck, Clock, XCircle, ShieldOff } from 'lucide-react';
import UsersTable from './UsersTable';

export default async function AdminUsersPage() {
  const users = await getAllUsersWithStats();

  const activeCount = users.filter(u =>
    !u.deletedAt && u.teams.some(t => t.status === 'active')
  ).length;
  const suspendedCount = users.filter(u => !!u.deletedAt).length;
  const expiredCount = users.filter(u =>
    !u.deletedAt && u.teams.some(t => t.status && t.status !== 'active' && t.status !== 'trialing')
  ).length;
  const freeTrialCount = users.filter(u =>
    !u.deletedAt &&
    !u.teams.some(t => t.status === 'active') &&
    !u.teams.some(t => t.status && t.status !== 'active' && t.status !== 'trialing')
  ).length;

  const summaryStats = [
    { label: 'Total Users', value: users.length, icon: Users, color: 'text-indigo-500', bg: 'bg-indigo-500/10' },
    { label: 'Active', value: activeCount, icon: UserCheck, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
    { label: 'Trial / Free', value: freeTrialCount, icon: Clock, color: 'text-cyan-500', bg: 'bg-cyan-500/10' },
    { label: 'Expired', value: expiredCount, icon: XCircle, color: 'text-red-500', bg: 'bg-red-500/10' },
    { label: 'Suspended', value: suspendedCount, icon: ShieldOff, color: 'text-orange-500', bg: 'bg-orange-500/10' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Manage all platform users — edit details, change roles, suspend accounts, and more.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {summaryStats.map(s => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="border-border/50">
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center gap-3">
                  <div className={`rounded-lg p-2 ${s.bg}`}>
                    <Icon className={`h-4 w-4 ${s.color}`} />
                  </div>
                  <div>
                    <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                    <p className="text-xs text-muted-foreground">{s.label}</p>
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
            <Users className="h-4 w-4 text-indigo-500" />
            All Users
          </CardTitle>
          <CardDescription>
            Search, filter, and manage every user on the platform.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UsersTable users={users} />
        </CardContent>
      </Card>
    </div>
  );
}