import { db } from '@/lib/db/drizzle';
import { offlinePayments, teams, plans, teamMembers, users } from '@/lib/db/schema';
import { desc, eq } from 'drizzle-orm';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Receipt, Clock, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import PaymentsTable from './PaymentsTable';

async function getOfflinePaymentsData() {
    // Fetch all payments with team name
    const rows = await db
        .select({
            id: offlinePayments.id,
            teamId: offlinePayments.teamId,
            teamName: teams.name,
            name: offlinePayments.name,
            phoneNumber: offlinePayments.phoneNumber,
            planName: offlinePayments.planName,
            status: offlinePayments.status,
            createdAt: offlinePayments.createdAt,
            updatedAt: offlinePayments.updatedAt,
        })
        .from(offlinePayments)
        .leftJoin(teams, eq(teams.id, offlinePayments.teamId))
        .orderBy(desc(offlinePayments.createdAt));

    // Fetch owner email per team
    const teamIds = [...new Set(rows.map(r => r.teamId))];
    let ownerMap = new Map<number, string>();
    if (teamIds.length > 0) {
        const ownerRows = await db
            .select({ teamId: teamMembers.teamId, email: users.email })
            .from(teamMembers)
            .innerJoin(users, eq(users.id, teamMembers.userId))
            .where(eq(teamMembers.role, 'owner'));
        ownerRows.forEach(o => o.teamId && ownerMap.set(o.teamId, o.email ?? ''));
    }

    return rows.map(r => ({
        ...r,
        ownerEmail: ownerMap.get(r.teamId) ?? null,
    }));
}

export default async function PaymentsPage() {
    const [payments, allPlans] = await Promise.all([
        getOfflinePaymentsData(),
        db.select({ id: plans.id, name: plans.name }).from(plans).orderBy(plans.name),
    ]);

    const pending = payments.filter(p => p.status === 'pending').length;
    const approved = payments.filter(p => p.status === 'approved').length;
    const declined = payments.filter(p => p.status === 'declined').length;

    const kpis = [
        { label: 'Total Requests', value: payments.length, icon: Receipt, color: 'text-indigo-500', bg: 'from-indigo-500/10 to-violet-500/10', border: 'border-indigo-500/20' },
        { label: 'Pending Review', value: pending, icon: Clock, color: 'text-amber-500', bg: 'from-amber-500/10 to-orange-500/10', border: 'border-amber-500/20' },
        { label: 'Approved', value: approved, icon: CheckCircle2, color: 'text-emerald-500', bg: 'from-emerald-500/10 to-teal-500/10', border: 'border-emerald-500/20' },
        { label: 'Declined', value: declined, icon: XCircle, color: 'text-red-500', bg: 'from-red-500/10 to-rose-500/10', border: 'border-red-500/20' },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <Receipt className="h-7 w-7 text-indigo-500" />
                        Offline Payment Requests
                    </h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Review, approve or decline offline payment requests from your customers.
                    </p>
                </div>
                {pending > 0 && (
                    <div className="flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-sm font-medium text-amber-600">
                        <AlertCircle className="h-4 w-4" />
                        {pending} pending {pending === 1 ? 'request' : 'requests'} need attention
                    </div>
                )}
            </div>

            {/* KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {kpis.map(k => {
                    const Icon = k.icon;
                    return (
                        <Card key={k.label} className={`border ${k.border} bg-gradient-to-br ${k.bg}`}>
                            <CardContent className="pt-5 pb-4">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{k.label}</p>
                                        <p className={`text-3xl font-bold mt-1 ${k.color}`}>{k.value}</p>
                                    </div>
                                    <div className="rounded-xl p-2.5 bg-background/40">
                                        <Icon className={`h-5 w-5 ${k.color}`} />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            {/* Payments Table */}
            <Card className="border-border/50">
                <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                        <Receipt className="h-4 w-4 text-indigo-500" />
                        All Payment Requests
                    </CardTitle>
                    <CardDescription>
                        Approve requests to instantly assign a plan, or decline and contact the customer.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <PaymentsTable payments={payments} plans={allPlans} />
                </CardContent>
            </Card>
        </div>
    );
}
