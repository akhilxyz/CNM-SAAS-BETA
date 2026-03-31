import { getAllSubscriptions, getBillingStats, getAllPlans } from '@/lib/db/admin-queries';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
    CreditCard, TrendingUp, CheckCircle2, XCircle, Clock, DollarSign,
    Activity, Users,
} from 'lucide-react';
import SubscriptionsTable from './SubscriptionsTable';

function fmtMoney(cents: number) {
    if (cents >= 100_00_000) return `₹${(cents / 100_00_000).toFixed(1)}Cr`;
    if (cents >= 1_00_000) return `₹${(cents / 1_00_000).toFixed(1)}L`;
    if (cents >= 1_000) return `₹${(cents / 100).toFixed(0)}`;
    return `₹${(cents / 100).toFixed(2)}`;
}

export default async function BillingPage() {
    const [subscriptions, stats, plans] = await Promise.all([
        getAllSubscriptions(),
        getBillingStats(),
        getAllPlans(),
    ]);

    const kpis = [
        {
            label: 'Monthly Recurring Revenue',
            value: fmtMoney(stats.mrr),
            sub: 'Active subscriptions only',
            icon: TrendingUp,
            color: 'text-emerald-500',
            bg: 'from-emerald-500/10 to-teal-500/10',
            border: 'border-emerald-500/20',
        },
        {
            label: 'Total Revenue (Active)',
            value: fmtMoney(stats.totalRevenue),
            sub: 'Sum of active plan amounts',
            icon: DollarSign,
            color: 'text-indigo-500',
            bg: 'from-indigo-500/10 to-violet-500/10',
            border: 'border-indigo-500/20',
        },
        {
            label: 'Active Subscriptions',
            value: stats.active,
            sub: `${stats.trialing} on trial`,
            icon: CheckCircle2,
            color: 'text-cyan-500',
            bg: 'from-cyan-500/10 to-blue-500/10',
            border: 'border-cyan-500/20',
        },
        {
            label: 'Total Teams',
            value: stats.total,
            sub: `${stats.canceled} canceled`,
            icon: Users,
            color: 'text-violet-500',
            bg: 'from-violet-500/10 to-purple-500/10',
            border: 'border-violet-500/20',
        },
        {
            label: 'Trial Teams',
            value: stats.trialing,
            sub: 'Currently in trial period',
            icon: Clock,
            color: 'text-amber-500',
            bg: 'from-amber-500/10 to-orange-500/10',
            border: 'border-amber-500/20',
        },
        {
            label: 'Canceled',
            value: stats.canceled,
            sub: 'Subscriptions canceled',
            icon: XCircle,
            color: 'text-red-500',
            bg: 'from-red-500/10 to-rose-500/10',
            border: 'border-red-500/20',
        },
    ];

    const planOptions = plans.map(p => ({
        id: p.id,
        name: p.name,
        amount: p.amount,
        interval: p.interval,
    }));

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                    <CreditCard className="h-7 w-7 text-indigo-500" />
                    Subscription & Billing
                </h1>
                <p className="text-muted-foreground mt-1 text-sm">
                    Track revenue, manage plans, upgrade/downgrade subscriptions, and monitor billing health.
                </p>
            </div>

            {/* Revenue KPI cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {kpis.map(k => {
                    const Icon = k.icon;
                    return (
                        <Card key={k.label} className={`border ${k.border} bg-gradient-to-br ${k.bg}`}>
                            <CardContent className="pt-5 pb-4">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{k.label}</p>
                                        <p className={`text-3xl font-bold mt-1 ${k.color}`}>{k.value}</p>
                                        <p className="text-xs text-muted-foreground mt-1">{k.sub}</p>
                                    </div>
                                    <div className={`rounded-xl p-2.5 bg-background/40`}>
                                        <Icon className={`h-5 w-5 ${k.color}`} />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            {/* Subscriptions table module */}
            <Card className="border-border/50">
                <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                        <Activity className="h-4 w-4 text-indigo-500" />
                        All Subscriptions
                    </CardTitle>
                    <CardDescription>
                        View, upgrade, downgrade, or cancel any team's subscription.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <SubscriptionsTable subscriptions={subscriptions} plans={planOptions} />
                </CardContent>
            </Card>
        </div>
    );
}
