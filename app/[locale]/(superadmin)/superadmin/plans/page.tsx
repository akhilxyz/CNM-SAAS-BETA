import { getAllPlans } from '@/lib/db/admin-queries';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Plus, Pencil, Users, Wifi, Bot, GitBranch, Send, BookUser,
  HardDrive, FileText, Check, X, CreditCard, Zap, Coins, ShoppingBag,
} from 'lucide-react';
import Link from 'next/link';
import { DeletePlanButton } from './delete-plan-button';

function FeatureRow({ label, enabled, icon: Icon }: { label: string; enabled: boolean; icon: React.FC<{ className?: string }> }) {
  return (
    <div className={`flex items-center gap-2.5 py-1.5 ${enabled ? '' : 'opacity-40'}`}>
      <div className={`rounded-full p-0.5 ${enabled ? 'bg-emerald-500/20 text-emerald-500' : 'bg-muted text-muted-foreground'}`}>
        {enabled ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
      </div>
      <Icon className={`h-3.5 w-3.5 ${enabled ? 'text-foreground' : 'text-muted-foreground'}`} />
      <span className={`text-sm ${enabled ? 'text-foreground' : 'text-muted-foreground'}`}>{label}</span>
    </div>
  );
}

function LimitPill({ icon: Icon, label, value, color }: {
  icon: React.FC<{ className?: string }>; label: string; value: number | string; color: string;
}) {
  return (
    <div className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${color}`}>
      <Icon className="h-3 w-3" />
      <span className="font-bold">{value === 0 ? '∞' : value}</span>
      <span className="text-opacity-80">{label}</span>
    </div>
  );
}

function planColor(index: number) {
  const palettes = [
    { gradient: 'from-indigo-500/10 to-purple-500/10', border: 'border-indigo-500/20', accent: 'text-indigo-500', badge: 'bg-indigo-500/15 text-indigo-500 border-indigo-500/30' },
    { gradient: 'from-cyan-500/10 to-blue-500/10', border: 'border-cyan-500/20', accent: 'text-cyan-500', badge: 'bg-cyan-500/15 text-cyan-500 border-cyan-500/30' },
    { gradient: 'from-emerald-500/10 to-teal-500/10', border: 'border-emerald-500/20', accent: 'text-emerald-500', badge: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' },
    { gradient: 'from-orange-500/10 to-amber-500/10', border: 'border-orange-500/20', accent: 'text-orange-500', badge: 'bg-orange-500/15 text-orange-500 border-orange-500/30' },
    { gradient: 'from-pink-500/10 to-rose-500/10', border: 'border-pink-500/20', accent: 'text-pink-500', badge: 'bg-pink-500/15 text-pink-500 border-pink-500/30' },
    { gradient: 'from-violet-500/10 to-purple-500/10', border: 'border-violet-500/20', accent: 'text-violet-500', badge: 'bg-violet-500/15 text-violet-500 border-violet-500/30' },
  ];
  return palettes[index % palettes.length];
}

export default async function AdminPlansPage() {
  const plans = await getAllPlans();

  const features = (plan: typeof plans[0]) => [
    { label: 'AI Assistant', enabled: plan.isAiEnabled, icon: Bot },
    { label: 'Automation Flows', enabled: plan.isFlowBuilderEnabled, icon: GitBranch },
    { label: 'Campaigns', enabled: plan.isCampaignsEnabled, icon: Send },
    { label: 'Message Templates', enabled: plan.isTemplatesEnabled, icon: FileText },
    { label: 'WooCommerce', enabled: plan.isWooCommerceEnabled, icon: ShoppingBag },
    { label: 'Drip Campaigns', enabled: plan.isDripCampaignsEnabled, icon: GitBranch },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Plans & Features</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Define what each plan includes — limits, features, and access controls.
          </p>
        </div>
        <Link href="/superadmin/plans/new">
          <Button className="gap-2">
            <Plus className="h-4 w-4" /> Create Plan
          </Button>
        </Link>
      </div>

      {/* Summary bar */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Total Plans', value: plans.length, icon: CreditCard, color: 'text-indigo-500', bg: 'bg-indigo-500/10' },
          { label: 'AI-Enabled Plans', value: plans.filter(p => p.isAiEnabled).length, icon: Bot, color: 'text-pink-500', bg: 'bg-pink-500/10' },
          { label: 'Automation Plans', value: plans.filter(p => p.isFlowBuilderEnabled).length, icon: Zap, color: 'text-orange-500', bg: 'bg-orange-500/10' },
        ].map(s => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="border-border/50">
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center gap-3">
                  <div className={`rounded-lg p-2 ${s.bg}`}>
                    <Icon className={`h-4 w-4 ${s.color}`} />
                  </div>
                  <div>
                    <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Plan cards */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((plan, i) => {
          const c = planColor(i);
          const price = (plan.amount / 100).toFixed(2);
          const enabledFeatures = features(plan).filter(f => f.enabled).length;

          return (
            <Card
              key={plan.id}
              className={`border ${c.border} bg-gradient-to-br ${c.gradient} relative overflow-hidden flex flex-col`}
            >
              <CardHeader className="pb-0 pt-5 px-5">
                {/* Plan name + price */}
                <div className="flex items-start justify-between">
                  <div>
                    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${c.badge} mb-2`}>
                      Plan #{plan.id}
                    </span>
                    <h3 className="text-xl font-bold">{plan.name}</h3>
                    {plan.description && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{plan.description}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <p className={`text-2xl font-bold ${c.accent}`}>
                      {plan.currency.toUpperCase()} {price}
                    </p>
                    <p className="text-xs text-muted-foreground">/{plan.interval}</p>
                    {plan.trialDays > 0 && (
                      <p className="text-xs text-muted-foreground mt-0.5">{plan.trialDays}d trial</p>
                    )}
                  </div>
                </div>

                {/* Features enabled count */}
                <div className="mt-3 flex items-center gap-1.5">
                  <div className={`h-1.5 flex-1 rounded-full bg-muted overflow-hidden`}>
                    <div
                      className={`h-full rounded-full ${c.accent.replace('text-', 'bg-')}`}
                      style={{ width: `${(enabledFeatures / 5) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">{enabledFeatures}/5 features</span>
                </div>
              </CardHeader>

              <CardContent className="px-5 pt-4 pb-3 flex-1">
                {/* Limits */}
                <div className="flex flex-wrap gap-1.5 mb-4">
                  <LimitPill icon={Users} label="users" value={plan.maxUsers} color={`${c.badge}`} />
                  <LimitPill icon={Wifi} label="WA" value={plan.maxInstances} color={`${c.badge}`} />
                  <LimitPill icon={BookUser} label="contacts" value={plan.maxContacts} color={`${c.badge}`} />
                  {plan.maxStorageMb > 0 && (
                    <LimitPill icon={HardDrive} label="MB storage" value={plan.maxStorageMb} color={`${c.badge}`} />
                  )}
                  {plan.maxToken > 0 && (
                    <LimitPill icon={Coins} label="tokens" value={plan.maxToken} color={`${c.badge}`} />
                  )}
                </div>

                {/* Feature list */}
                <div className="border-t pt-3 space-y-0.5">
                  {features(plan).map(f => (
                    <FeatureRow key={f.label} label={f.label} enabled={f.enabled} icon={f.icon} />
                  ))}
                </div>
              </CardContent>

              <CardFooter className="px-5 pb-4 pt-3 border-t bg-background/30 flex gap-2">
                <Link href={`/superadmin/plans/${plan.id}`} className="flex-1">
                  <Button variant="outline" size="sm" className="w-full gap-1.5">
                    <Pencil className="h-3.5 w-3.5" /> Edit Plan
                  </Button>
                </Link>
                <DeletePlanButton id={plan.id} />
              </CardFooter>
            </Card>
          );
        })}

        {/* Add new plan card */}
        <Link href="/superadmin/plans/new">
          <div className="flex h-full min-h-[280px] items-center justify-center rounded-xl border-2 border-dashed border-border hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all cursor-pointer group">
            <div className="text-center space-y-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted group-hover:bg-indigo-500/15 transition-colors">
                <Plus className="h-5 w-5 text-muted-foreground group-hover:text-indigo-500 transition-colors" />
              </div>
              <p className="text-sm font-medium text-muted-foreground group-hover:text-indigo-500 transition-colors">
                New Plan
              </p>
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}