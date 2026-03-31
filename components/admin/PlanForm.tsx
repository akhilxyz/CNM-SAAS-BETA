'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { upsertPlan, ActionState } from '@/app/[locale]/(superadmin)/admin-actions';
import {
  Loader2, Save, DollarSign, Users, Wifi, BookUser, HardDrive, Coins,
  Bot, GitBranch, Send, FileText, ShoppingBag,
} from 'lucide-react';

type PlanData = {
  id?: number;
  name: string;
  description?: string | null;
  amount: number;
  interval: string;
  trialDays: number;
  maxUsers: number;
  maxContacts: number;
  maxInstances: number;
  maxStorageMb: number;
  maxToken: number;
  isAiEnabled: boolean;
  isFlowBuilderEnabled: boolean;
  isCampaignsEnabled: boolean;
  isTemplatesEnabled: boolean;
  isWooCommerceEnabled: boolean;
  isDripCampaignsEnabled: boolean;
};

const initialState: ActionState = {};

interface FeatureSwitchProps {
  name: string;
  label: string;
  description: string;
  defaultChecked?: boolean;
  icon: React.FC<{ className?: string }>;
}

function FeatureSwitch({ name, label, description, defaultChecked, icon: Icon }: FeatureSwitchProps) {
  return (
    <div className="flex items-center justify-between rounded-lg border p-3 hover:bg-muted/30 transition-colors">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-muted p-1.5">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="space-y-0.5">
          <Label htmlFor={name} className="text-sm font-medium cursor-pointer">{label}</Label>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <Switch name={name} id={name} defaultChecked={defaultChecked} />
    </div>
  );
}

export function PlanForm({ initialData }: { initialData?: PlanData }) {
  const [state, formAction, isPending] = useActionState(upsertPlan, initialState);

  const defaultPrice = initialData ? (initialData.amount / 100).toFixed(2) : '';

  return (
    <form action={formAction}>
      {initialData?.id && <input type="hidden" name="id" value={initialData.id} />}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left column */}
        <div className="space-y-5">
          {/* Basic info */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Plan Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Plan Name</Label>
                <Input id="name" name="name" defaultValue={initialData?.name} required placeholder="e.g. Pro, Enterprise" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" name="description" defaultValue={initialData?.description || ''} placeholder="Brief description of this plan…" rows={2} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="amount">Price</Label>
                  <div className="relative">
                    <DollarSign className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="amount" name="amount"
                      defaultValue={defaultPrice} placeholder="0.00"
                      className="pl-9" required type="number" step="0.01" min="0"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="interval">Billing Cycle</Label>
                  <Select name="interval" defaultValue={initialData?.interval || 'month'}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="month">Monthly</SelectItem>
                      <SelectItem value="year">Yearly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="trialDays">Trial Period (days)</Label>
                <Input type="number" id="trialDays" name="trialDays" defaultValue={initialData?.trialDays ?? 0} required min={0} placeholder="0" />
                <p className="text-xs text-muted-foreground">Set to 0 if no trial period.</p>
              </div>
            </CardContent>
          </Card>

          {/* Limits */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Usage Limits</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="maxUsers" className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-muted-foreground" /> Max Users
                  </Label>
                  <Input type="number" id="maxUsers" name="maxUsers" defaultValue={initialData?.maxUsers ?? 1} required min={1} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="maxInstances" className="flex items-center gap-1.5">
                    <Wifi className="h-3.5 w-3.5 text-muted-foreground" /> WA Instances
                  </Label>
                  <Input type="number" id="maxInstances" name="maxInstances" defaultValue={initialData?.maxInstances ?? 1} required min={0} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="maxContacts" className="flex items-center gap-1.5">
                    <BookUser className="h-3.5 w-3.5 text-muted-foreground" /> Max Contacts
                  </Label>
                  <Input type="number" id="maxContacts" name="maxContacts" defaultValue={initialData?.maxContacts ?? 1000} required min={0} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="maxStorageMb" className="flex items-center gap-1.5">
                    <HardDrive className="h-3.5 w-3.5 text-muted-foreground" /> Storage (MB)
                  </Label>
                  <Input type="number" id="maxStorageMb" name="maxStorageMb" defaultValue={initialData?.maxStorageMb ?? 0} min={0} />
                  <p className="text-xs text-muted-foreground">0 = unlimited</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="maxToken" className="flex items-center gap-1.5">
                    <Coins className="h-3.5 w-3.5 text-muted-foreground" /> Max Tokens
                  </Label>
                  <Input type="number" id="maxToken" name="maxToken" defaultValue={initialData?.maxToken ?? 0} min={0} />
                  <p className="text-xs text-muted-foreground">0 = unlimited</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right column — Features */}
        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Feature Access</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Control which features are available on this plan.</p>
            </CardHeader>
            <CardContent className="space-y-3">
              <FeatureSwitch
                name="isAiEnabled"
                label="AI Assistant"
                description="AI-powered chat replies and smart automation"
                defaultChecked={initialData?.isAiEnabled}
                icon={Bot}
              />
              <FeatureSwitch
                name="isFlowBuilderEnabled"
                label="Automation Flows"
                description="Visual drag-and-drop automation builder"
                defaultChecked={initialData?.isFlowBuilderEnabled}
                icon={GitBranch}
              />
              <FeatureSwitch
                name="isCampaignsEnabled"
                label="Campaigns"
                description="Bulk messaging and broadcast campaigns"
                defaultChecked={initialData?.isCampaignsEnabled}
                icon={Send}
              />
              <FeatureSwitch
                name="isTemplatesEnabled"
                label="Message Templates"
                description="WhatsApp Business API approved templates"
                defaultChecked={initialData?.isTemplatesEnabled}
                icon={FileText}
              />
              <FeatureSwitch
                name="isWooCommerceEnabled"
                label="WooCommerce Module"
                description="WooCommerce x WhatsApp integration"
                defaultChecked={initialData?.isWooCommerceEnabled}
                icon={ShoppingBag}
              />
              <FeatureSwitch
                name="isDripCampaignsEnabled"
                label="Drip Campaigns"
                description="Automated multi-step sequential messaging"
                defaultChecked={initialData?.isDripCampaignsEnabled}
                icon={GitBranch}
              />
            </CardContent>
          </Card>

          {/* Errors */}
          {state.error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {state.error}
            </div>
          )}
          {state.success && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600">
              {state.success}
            </div>
          )}

          <Button type="submit" disabled={isPending} className="w-full gap-2" size="lg">
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {initialData?.id ? 'Save Changes' : 'Create Plan'}
          </Button>
        </div>
      </div>
    </form>
  );
}