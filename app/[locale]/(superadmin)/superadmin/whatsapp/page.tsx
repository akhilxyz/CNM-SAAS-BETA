import { getAllWAInstances, getWAStats } from '@/lib/db/admin-queries';
import { db } from '@/lib/db/drizzle';
import { teams } from '@/lib/db/schema';
import { asc } from 'drizzle-orm';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Smartphone, Wifi, WifiOff, Globe, Zap, MessageSquare } from 'lucide-react';
import InstancesTable from './InstancesTable';

export default async function WhatsAppManagementPage() {
    const [instances, stats, allTeams] = await Promise.all([
        getAllWAInstances(),
        getWAStats(),
        db.select({ id: teams.id, name: teams.name }).from(teams).orderBy(asc(teams.name)),
    ]);

    const totalChats = instances.reduce((s, i) => s + i.chatCount, 0);

    const kpis = [
        { label: 'Total Instances', value: stats.total, icon: Smartphone, color: 'text-indigo-500', bg: 'from-indigo-500/10 to-violet-500/10', border: 'border-indigo-500/20' },
        { label: 'Connected', value: stats.withNumber, icon: Wifi, color: 'text-emerald-500', bg: 'from-emerald-500/10 to-teal-500/10', border: 'border-emerald-500/20' },
        { label: 'Not Connected', value: stats.unconnected, icon: WifiOff, color: 'text-orange-500', bg: 'from-orange-500/10 to-amber-500/10', border: 'border-orange-500/20' },
        { label: 'Baileys Instances', value: stats.baileys, icon: Zap, color: 'text-cyan-500', bg: 'from-cyan-500/10 to-blue-500/10', border: 'border-cyan-500/20' },
        { label: 'Meta API Instances', value: stats.meta, icon: Globe, color: 'text-green-600', bg: 'from-green-500/10 to-emerald-500/10', border: 'border-green-500/20' },
        { label: 'Total Chats', value: totalChats, icon: MessageSquare, color: 'text-violet-500', bg: 'from-violet-500/10 to-purple-500/10', border: 'border-violet-500/20' },
    ];

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                    <Smartphone className="h-7 w-7 text-green-500" />
                    WhatsApp API Management
                </h1>
                <p className="text-muted-foreground mt-1 text-sm">
                    Monitor all WhatsApp instances, assign numbers to teams, restart or disconnect connections.
                </p>
            </div>

            {/* KPI Cards */}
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

            {/* Instances Table */}
            <Card className="border-border/50">
                <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                        <Smartphone className="h-4 w-4 text-green-500" />
                        All WhatsApp Instances
                    </CardTitle>
                    <CardDescription>
                        View instance details, reassign to teams, restart connections, or disconnect numbers.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <InstancesTable instances={instances} teams={allTeams} />
                </CardContent>
            </Card>
        </div>
    );
}
