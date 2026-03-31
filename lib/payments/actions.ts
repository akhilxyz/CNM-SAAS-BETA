'use server';

import { redirect } from 'next/navigation';
import { createCheckoutSession, createCustomerPortalSession, stripe } from './stripe';
import { withTeam } from '@/lib/auth/middleware';
import { db } from '@/lib/db/drizzle';
import { teams, plans, offlinePayments } from '@/lib/db/schema';
import { razorpay } from './razorpay';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { eq, and } from 'drizzle-orm';

export const checkoutAction = withTeam(async (formData, team) => {
  const priceId = formData.get('priceId') as string;
  await createCheckoutSession({ team: team, priceId });
});

export const customerPortalAction = withTeam(async (_, team) => {
  const portalSession = await createCustomerPortalSession(team);
  redirect(portalSession.url);
});

export const joinFreePlanAction = withTeam(async (formData, team) => {
  const planId = parseInt(formData.get('planId') as string);
  const plan = await db.query.plans.findFirst({
    where: eq(plans.id, planId)
  });

  if (!plan || plan.amount > 0) {
    throw new Error("Este plano não é gratuito.");
  }

  if (team.stripeSubscriptionId && team.subscriptionStatus === 'active') {
    try {
      await stripe.subscriptions.cancel(team.stripeSubscriptionId);
    } catch (error) {
      console.error("Erro ao cancelar assinatura anterior no Stripe:", error);
    }
  }

  await db.update(teams).set({
    planId: plan.id,
    subscriptionStatus: 'active',
    stripeSubscriptionId: null,
    stripeProductId: null,
    planName: plan.name,
    storageLimitMb: plan.maxStorageMb,
    totalTokens: plan.maxToken,
    updatedAt: new Date()
  }).where(eq(teams.id, team.id));

  redirect('/dashboard');
});

export const razorpayCreateOrderAction = withTeam(async (formData, team) => {
  const priceId = formData.get('priceId') as string;
  const plan = await db.query.plans.findFirst({
    where: eq(plans.stripePriceId, priceId)
  });

  if (!plan) {
    throw new Error('Plan not found.');
  }

  const options = {
    amount: plan.amount,
    currency: 'INR',
    receipt: `receipt_${team.id}_${Date.now()}`,
    notes: {
      teamId: team.id.toString(),
      planId: plan.id.toString(),
    },
  };

  try {
    const order = await razorpay.orders.create(options);
    return {
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      planId: plan.id,
      keyId: process.env.RAZORPAY_KEY_ID
    };
  } catch (error) {
    console.error('Error creating Razorpay order:', error);
    throw new Error('Failed to create Razorpay order');
  }
});

export const verifyRazorpayPaymentAction = withTeam(async (formData, team) => {
  const razorpay_payment_id = formData.get('razorpay_payment_id') as string;
  const razorpay_order_id = formData.get('razorpay_order_id') as string;
  const razorpay_signature = formData.get('razorpay_signature') as string;
  const planIdStr = formData.get('planId') as string;
  const planId = parseInt(planIdStr);

  const secret = process.env.RAZORPAY_KEY_SECRET || '';

  const generated_signature = crypto
    .createHmac('sha256', secret)
    .update(razorpay_order_id + '|' + razorpay_payment_id)
    .digest('hex');

  if (generated_signature !== razorpay_signature) {
    throw new Error('Payment verification failed');
  }

  const plan = await db.query.plans.findFirst({
    where: eq(plans.id, planId)
  });

  if (!plan) {
    throw new Error('Plan not found');
  }

  if (team.stripeSubscriptionId && team.subscriptionStatus === 'active') {
    try {
      await stripe.subscriptions.cancel(team.stripeSubscriptionId);
    } catch (error) {
      console.error("Erro ao cancelar assinatura anterior no Stripe:", error);
    }
  }

  await db.update(teams).set({
    planId: plan.id,
    subscriptionStatus: 'active',
    stripeSubscriptionId: null,
    stripeProductId: null,
    planName: plan.name,
    storageLimitMb: plan.maxStorageMb,
    totalTokens: plan.maxToken,
    updatedAt: new Date()
  }).where(eq(teams.id, team.id));

  return { success: true };
});

export const submitOfflinePaymentAction = withTeam(async (formData, team) => {
  const name = formData.get('name') as string;
  const phoneNumber = formData.get('phoneNumber') as string;
  const planIdStr = formData.get('planId') as string;
  const planId = parseInt(planIdStr);

  if (!name || !phoneNumber || !planId) {
    throw new Error('Missing fields');
  }

  const plan = await db.query.plans.findFirst({
    where: eq(plans.id, planId)
  });

  if (!plan) {
    throw new Error('Plan not found');
  }

  const existingPendingPayment = await db.query.offlinePayments.findFirst({
    where: and(
      eq(offlinePayments.teamId, team.id),
      eq(offlinePayments.status, 'pending')
    )
  });

  if (existingPendingPayment) {
    throw new Error('You already have a pending upgrade request. Please wait for the admin to process it.');
  }

  await db.insert(offlinePayments).values({
    id: uuidv4(),
    teamId: team.id,
    name,
    phoneNumber,
    planName: plan.name,
    status: 'pending',
  });

  return { success: true };
});