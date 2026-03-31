'use client';

import { useState } from 'react';
import { Check, Loader2, MessageCircle, Sparkles, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { checkoutAction, joinFreePlanAction, customerPortalAction, razorpayCreateOrderAction, verifyRazorpayPaymentAction, submitOfflinePaymentAction } from '@/lib/payments/actions';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBranding } from '@/providers/branding-provider';
import Script from 'next/script';
import { toast } from 'sonner';

type Plan = {
  id: number;
  name: string;
  description: string | null;
  amount: number;
  interval: string;
  currency: string;
  stripePriceId: string;
  maxUsers: number;
  maxContacts: number;
  maxInstances: number;
  isAiEnabled: boolean;
  isFlowBuilderEnabled: boolean;
  isCampaignsEnabled: boolean;
  isTemplatesEnabled: boolean;
};


type TeamData = {
  planId: number | null;
  subscriptionStatus: string | null;
};

export function PricingClient({ allPlans, currentTeam }: { allPlans: Plan[], currentTeam?: TeamData }) {
  const [billingCycle, setBillingCycle] = useState<'month' | 'year'>('month');
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [isPortalLoading, setIsPortalLoading] = useState(false);
  const { branding } = useBranding();

  const [isConfirmationOpen, setIsConfirmationOpen] = useState(false);
  const [selectedFreePlan, setSelectedFreePlan] = useState<Plan | null>(null);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedPaidPlan, setSelectedPaidPlan] = useState<Plan | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'online' | 'offline'>('online');
  const [offlineForm, setOfflineForm] = useState({ name: '', phoneNumber: '' });
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const featuredPlanIndex = 1;
  const filteredPlans = allPlans.filter((plan) => plan.interval === billingCycle);

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(amount / 100);
  };

  const handlePlanSelection = async (plan: Plan) => {
    if (plan.amount === 0) {
      setSelectedFreePlan(plan);
      setIsConfirmationOpen(true);
    } else {
      setSelectedPaidPlan(plan);
      setIsPaymentModalOpen(true);
      setPaymentMethod('online');
    }
  };

  const handleStripePayment = async () => {
    if (!selectedPaidPlan) return;
    setIsProcessingPayment(true);
    try {
      const formData = new FormData();
      formData.append('priceId', selectedPaidPlan.stripePriceId);
      await checkoutAction(formData);
    } catch (error) {
      toast.error('Failed to start Stripe checkout');
      setIsProcessingPayment(false);
    }
  };

  const handleRazorpayPayment = async () => {
    if (!selectedPaidPlan) return;
    setIsProcessingPayment(true);
    try {
      const formData = new FormData();
      formData.append('priceId', selectedPaidPlan.stripePriceId);

      const order = await razorpayCreateOrderAction(formData);

      const options = {
        key: order.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
        amount: order.amount,
        currency: order.currency,
        name: branding?.name || 'CNM',
        description: `Subscription to ${selectedPaidPlan.name}`,
        order_id: order.id,
        handler: async function (response: any) {
          try {
            const verifyData = new FormData();
            verifyData.append('razorpay_payment_id', response.razorpay_payment_id);
            verifyData.append('razorpay_order_id', response.razorpay_order_id);
            verifyData.append('razorpay_signature', response.razorpay_signature);
            verifyData.append('planId', order.planId.toString());

            await verifyRazorpayPaymentAction(verifyData);
            toast.success('Payment successful!');
            window.location.href = '/dashboard';
          } catch (err) {
            toast.error('Payment verification failed');
            setIsProcessingPayment(false);
          }
        },
        prefill: {
          name: currentTeam?.planId ? 'Team Owner' : '',
        },
        theme: {
          color: '#000000'
        },
        modal: {
          ondismiss: function () {
            setIsProcessingPayment(false);
          }
        }
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', function (response: any) {
        toast.error(`Payment Failed: ${response.error.description}`);
        setIsProcessingPayment(false);
      });
      rzp.open();
    } catch (error) {
      toast.error('Failed to initialize Razorpay checkout');
      setIsProcessingPayment(false);
    }
  };

  const handleOfflineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPaidPlan) return;
    setIsProcessingPayment(true);
    try {
      const formData = new FormData();
      formData.append('name', offlineForm.name);
      formData.append('phoneNumber', offlineForm.phoneNumber);
      formData.append('planId', selectedPaidPlan.id.toString());

      await submitOfflinePaymentAction(formData);
      toast.success('Your request has been submitted. Our executive will contact you shortly!');
      setIsPaymentModalOpen(false);
      setOfflineForm({ name: '', phoneNumber: '' });
      window.location.href = '/dashboard';
    } catch (error) {
      toast.error('Failed to submit request');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const confirmFreePlan = async () => {
    if (!selectedFreePlan) return;
    setLoadingId(selectedFreePlan.id);
    const formData = new FormData();
    formData.append('planId', selectedFreePlan.id.toString());
    await joinFreePlanAction(formData);
  };

  const handlePortalAccess = async () => {
    setIsPortalLoading(true);
    await customerPortalAction(new FormData());
    setIsPortalLoading(false);
  };

  return (
    <div className="min-h-full w-full bg-background dark:bg-black py-16 px-4 sm:px-6 lg:px-8 overflow-y-auto font-sans">
      <div className="max-w-7xl mx-auto text-center mb-16">
        <div className="flex items-center justify-center gap-2 mb-4">
          <MessageCircle className="h-5 w-5 text-primary" />
          <span className="text-sm font-medium tracking-wide uppercase text-primary">{branding?.name || 'CNM'}</span>
        </div>

        <h1 className="text-4xl font-medium text-foreground sm:text-6xl tracking-tight mb-4">
          Scale your Support
          <br />
          <span className="text-muted-foreground/80">With Powerful Automation</span>
        </h1>

        <p className="max-w-xl mx-auto text-lg text-muted-foreground mb-10">
          From solo entrepreneurs to large support teams. Choose the plan that fits your volume of messages and automation needs.
        </p>

        {/* Billing Toggle */}
        <div className="flex flex-col items-center gap-6">
          <div className="relative inline-flex bg-muted/50 dark:bg-zinc-900 border border-border p-1 rounded-full">
            <button
              onClick={() => setBillingCycle('month')}
              className={cn(
                "relative w-32 py-2 text-sm font-medium rounded-full z-10 transition-colors duration-200",
                billingCycle === 'month' ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingCycle('year')}
              className={cn(
                "relative w-32 py-2 text-sm font-medium rounded-full z-10 transition-colors duration-200",
                billingCycle === 'year' ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              Annually
            </button>
            <div
              className={cn(
                "absolute top-1 bottom-1 left-1 w-32 bg-background dark:bg-zinc-800 rounded-full shadow-sm transition-transform duration-300 ease-in-out border border-border/50",
                billingCycle === 'year' && "translate-x-full"
              )}
            />
          </div>

          {/* Manage Subscription Link - Always visible if user has a team */}
          {currentTeam && currentTeam.subscriptionStatus === 'active' && (
            <button
              onClick={handlePortalAccess}
              disabled={isPortalLoading}
              className="text-sm text-muted-foreground underline hover:text-foreground flex items-center gap-1"
            >
              {isPortalLoading && <Loader2 className="h-3 w-3 animate-spin" />}
              Manage Billing & Invoices on Stripe
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-7xl mx-auto items-start pb-40">
        {filteredPlans.map((plan, index) => {
          const isFeatured = index === featuredPlanIndex;
          const isCurrentPlan = currentTeam?.planId === plan.id;

          return (
            <div
              key={plan.id}
              className={cn(
                "relative flex flex-col p-8 transition-all duration-300 h-full",
                "rounded-[2.5rem] border",
                isFeatured
                  ? "bg-zinc-900 border-primary shadow-[0_0_40px_-10px_hsl(var(--primary)/0.3)] dark:bg-zinc-900 dark:border-primary z-10 scale-105"
                  : "bg-background border-border hover:border-foreground/20 dark:bg-black dark:border-zinc-800",

              )}
            >
              <div className="mb-8">
                <div className="h-12 w-12 rounded-full border border-border/50 bg-gradient-to-br from-background to-muted flex items-center justify-center mb-6">
                  <MessageCircle className={cn("h-6 w-6", isFeatured ? "text-primary" : "text-foreground")} />
                </div>

                <h3 className={cn("text-2xl font-medium mb-2", isFeatured ? "text-white" : "text-foreground")}>
                  {plan.name}
                  {isCurrentPlan && <span className="ml-2 text-xs bg-green-500/20 text-green-500 px-2 py-1 rounded-full border border-green-500/30">Active</span>}
                </h3>
                <p className={cn("text-sm", isFeatured ? "text-zinc-400" : "text-muted-foreground")}>
                  {plan.description || "Ideal for growing businesses."}
                </p>
              </div>

              <div className="mb-8 flex items-baseline gap-1">
                <span className={cn("text-5xl font-semibold tracking-tight", isFeatured ? "text-white" : "text-foreground")}>
                  {plan.amount === 0 ? "Free" : formatCurrency(plan.amount, plan.currency || 'INR')}
                </span>
                {plan.amount > 0 && (
                  <span className={cn("text-sm", isFeatured ? "text-zinc-500" : "text-muted-foreground")}>
                    / {plan.interval === 'month' ? 'month' : 'year'}
                  </span>
                )}
              </div>

              <Button
                onClick={() => handlePlanSelection(plan)}
                disabled={loadingId === plan.id || isCurrentPlan}
                className={cn(
                  "w-full rounded-full h-12 font-medium text-sm mb-10 transition-all",
                  isFeatured
                    ? "bg-primary text-primary-foreground hover:bg-primary/90 border-0 shadow-lg shadow-primary/20"
                    : "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700",
                  isCurrentPlan && "opacity-50 cursor-not-allowed bg-muted text-muted-foreground hover:bg-muted"
                )}
              >
                {loadingId === plan.id ? (
                  <Loader2 className="animate-spin h-4 w-4" />
                ) : isCurrentPlan ? (
                  "Current Plan"
                ) : (
                  plan.amount === 0 ? "Downgrade to Free" : "Upgrade / Switch"
                )}
              </Button>

              <div className="space-y-6 flex-1">
                <p className={cn("text-sm font-medium", isFeatured ? "text-white" : "text-foreground")}>What's included</p>
                <ul className="space-y-4">
                  <FeatureItem text={`${plan.maxUsers} Team Members`} isFeatured={isFeatured} />
                  <FeatureItem text={`${plan.maxContacts.toLocaleString()} Contacts`} isFeatured={isFeatured} />
                  <FeatureItem text={`${plan.maxInstances} WhatsApp Connections`} isFeatured={isFeatured} />
                  <FeatureItem text="AI Agent (OpenAI/Gemini)" isEnabled={plan.isAiEnabled} isFeatured={isFeatured} />
                  <FeatureItem text="Visual Flow Builder" isEnabled={plan.isFlowBuilderEnabled} isFeatured={isFeatured} />
                  <FeatureItem text="Mass Campaigns" isEnabled={plan.isCampaignsEnabled} isFeatured={isFeatured} />
                  <FeatureItem text="WABA Templates" isEnabled={plan.isTemplatesEnabled} isFeatured={isFeatured} />
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      {/* Script for Razorpay */}
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      {/* Payment Options Modal */}
      <Dialog open={isPaymentModalOpen} onOpenChange={setIsPaymentModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Complete your Upgrade</DialogTitle>
            <DialogDescription>
              Choose how you want to pay for the <strong>{selectedPaidPlan?.name}</strong> plan.
            </DialogDescription>
          </DialogHeader>

          <div className="flex bg-muted/50 p-1 rounded-lg mb-4">
            <button
              onClick={() => setPaymentMethod('online')}
              className={cn("flex-1 py-2 text-sm font-medium rounded-md transition-all", paymentMethod === 'online' ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              Pay Online
            </button>
            <button
              onClick={() => setPaymentMethod('offline')}
              className={cn("flex-1 py-2 text-sm font-medium rounded-md transition-all", paymentMethod === 'offline' ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              Pay Offline
            </button>
          </div>

          <div className="py-2">
            {paymentMethod === 'online' ? (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground mb-4">Select a payment gateway to proceed with your transaction.</p>

                {/* <Button
                  onClick={handleStripePayment}
                  disabled={isProcessingPayment}
                  className="w-full justify-between h-14 bg-[#635BFF] hover:bg-[#635BFF]/90 text-white"
                >
                  <span className="flex items-center gap-2 font-semibold text-lg">
                    Stripe
                  </span>
                  {isProcessingPayment ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-5 w-5" />}
                </Button> */}

                <Button
                  onClick={handleRazorpayPayment}
                  disabled={isProcessingPayment}
                  className="w-full justify-between h-14 bg-[#02042B] hover:bg-[#02042B]/90 text-white"
                >
                  <span className="flex items-center gap-2 font-semibold text-lg">
                    PAY NOW
                  </span>
                  {isProcessingPayment ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-5 w-5" />}
                </Button>
              </div>
            ) : (
              <form onSubmit={handleOfflineSubmit} className="space-y-4">
                <p className="text-sm text-muted-foreground mb-4">Provide your details and we will contact you to process the payment manually.</p>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Name</label>
                  <input
                    type="text"
                    required
                    value={offlineForm.name}
                    onChange={e => setOfflineForm({ ...offlineForm, name: e.target.value })}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    placeholder="John Doe"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={offlineForm.phoneNumber}
                    onChange={e => setOfflineForm({ ...offlineForm, phoneNumber: e.target.value })}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    placeholder="+1 234 567 8900"
                  />
                </div>
                <Button type="submit" disabled={isProcessingPayment} className="w-full mt-4">
                  {isProcessingPayment ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Submit Request
                </Button>
              </form>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de Confirmação para Plano Free */}
      <Dialog open={isConfirmationOpen} onOpenChange={setIsConfirmationOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Confirm Downgrade</DialogTitle>
            <DialogDescription>
              You are switching to the <strong>{selectedFreePlan?.name}</strong> plan. Some features may be limited immediately.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <div className="flex items-start gap-3 p-4 bg-muted/50 rounded-lg">
              <Sparkles className="h-5 w-5 text-primary mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Plan Limits</p>
                <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-1">
                  <li>{selectedFreePlan?.maxUsers} User(s)</li>
                  <li>{selectedFreePlan?.maxContacts} Contacts</li>
                  <li>{selectedFreePlan?.maxInstances} WhatsApp Connection</li>
                </ul>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsConfirmationOpen(false)}>Cancel</Button>
            <Button onClick={confirmFreePlan} disabled={loadingId !== null}>
              {loadingId === selectedFreePlan?.id ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ArrowRight className="h-4 w-4 mr-2" />}
              Confirm Switch
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FeatureItem({ text, isEnabled = true, isFeatured }: { text: string; isEnabled?: boolean; isFeatured: boolean }) {
  return (
    <li className="flex items-center gap-3">
      <div className={cn(
        "flex items-center justify-center h-5 w-5 rounded-full border shrink-0",
        isEnabled
          ? (isFeatured ? "border-primary text-primary bg-primary/10" : "border-foreground text-foreground")
          : (isFeatured ? "border-zinc-700 text-zinc-700" : "border-zinc-300 text-zinc-300 dark:border-zinc-800 dark:text-zinc-800")
      )}>
        <Check className="h-3 w-3" />
      </div>
      <span className={cn(
        "text-sm",
        isEnabled
          ? (isFeatured ? "text-zinc-300" : "text-muted-foreground")
          : (isFeatured ? "text-zinc-700 line-through" : "text-zinc-300 dark:text-zinc-800 line-through")
      )}>
        {text}
      </span>
    </li>
  );
}