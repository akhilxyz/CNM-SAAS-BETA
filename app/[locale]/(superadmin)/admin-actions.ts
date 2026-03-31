'use server';

import { db } from '@/lib/db/drizzle';
import { users, teams, plans, teamMembers, activityLogs, invitations } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { getUser } from '@/lib/db/queries';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { stripe } from '@/lib/payments/stripe';
import { razorpay } from '@/lib/payments/razorpay';
import { hashPassword } from '@/lib/auth/session';
import { ActivityType, NewUser, NewTeam, NewTeamMember, NewActivityLog } from '@/lib/db/schema';

export type ActionState = {
  error?: string;
  success?: string;
};

const planSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  amount: z.coerce.number().min(0),
  interval: z.enum(['month', 'year']),
  trialDays: z.coerce.number().min(0).default(0),
  maxUsers: z.coerce.number().min(1),
  maxContacts: z.coerce.number().min(0),
  maxInstances: z.coerce.number().min(0),
  maxStorageMb: z.coerce.number().min(0).default(0),
  maxToken: z.coerce.number().min(0).default(0),
  isAiEnabled: z.boolean(),
  isFlowBuilderEnabled: z.boolean(),
  isCampaignsEnabled: z.boolean(),
  isTemplatesEnabled: z.boolean(),
  isWooCommerceEnabled: z.boolean(),
  isDripCampaignsEnabled: z.boolean(),
});

const createTeamSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
  planId: z.string().min(1),
});

export async function createTeam(prevState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const adminUser = await verifyAdmin();

    const rawData = {
      name: formData.get('name'),
      email: formData.get('email'),
      password: formData.get('password'),
      planId: formData.get('planId'),
    };

    const validated = createTeamSchema.safeParse(rawData);

    if (!validated.success) {
      return { error: validated.error.issues[0].message };
    }

    const { name, email, password, planId } = validated.data;

    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, email)
    });

    if (existingUser) {
      return { error: 'User with this email already exists' };
    }

    const passwordHash = await hashPassword(password);

    const newUser: NewUser = {
      name: email.split('@')[0], // Default name from email
      email,
      passwordHash,
      role: 'owner', // Team owner
    };

    const [createdUser] = await db.insert(users).values(newUser).returning();

    const selectedPlan = await db.query.plans.findFirst({
      where: eq(plans.id, parseInt(planId))
    });

    if (!selectedPlan) {
      return { error: 'Invalid plan selected' };
    }

    const newTeam: NewTeam = {
      name: name,
      planId: parseInt(planId),
      planName: selectedPlan.name,
      subscriptionStatus: 'active', // Manually set to active since admin created it
      storageLimitMb: selectedPlan.maxStorageMb,
      totalTokens: selectedPlan.maxToken,
    };

    const [createdTeam] = await db.insert(teams).values(newTeam).returning();

    const newTeamMember: NewTeamMember = {
      userId: createdUser.id,
      teamId: createdTeam.id,
      role: 'owner'
    };

    await db.insert(teamMembers).values(newTeamMember);

    // Log the creation
    const activityLog: NewActivityLog = {
      teamId: createdTeam.id,
      userId: adminUser.id,
      action: ActivityType.CREATE_TEAM,
      ipAddress: '',
    };
    await db.insert(activityLogs).values(activityLog);

  } catch (error: any) {
    return { error: error.message };
  }

  revalidatePath('/superadmin/teams');
  redirect('/superadmin/teams');
}

async function verifyAdmin() {
  const user = await getUser();
  if (!user || user.role !== 'superadmin') {
    throw new Error('Unauthorized');
  }
  return user;
}

export async function deleteUser(userId: number): Promise<ActionState> {
  try {
    const currentUser = await verifyAdmin();

    if (currentUser.id === userId) {
      return { error: 'Cannot delete your own account.' };
    }

    await db.delete(teamMembers).where(eq(teamMembers.userId, userId));
    await db.delete(activityLogs).where(eq(activityLogs.userId, userId));

    await db.delete(users).where(eq(users.id, userId));
    revalidatePath('/superadmin/users');
    return { success: 'User deleted successfully' };
  } catch (error: any) {
    return { error: error.message || 'Failed to delete user' };
  }
}

export async function editUser(userId: number, data: { name?: string; email?: string; role?: string }): Promise<ActionState> {
  try {
    await verifyAdmin();

    await db.update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, userId));

    revalidatePath('/superadmin/users');
    return { success: 'User updated successfully' };
  } catch (error: any) {
    return { error: error.message || 'Failed to update user' };
  }
}

export async function suspendUser(userId: number): Promise<ActionState> {
  try {
    const currentUser = await verifyAdmin();
    if (currentUser.id === userId) return { error: 'Cannot suspend your own account.' };

    await db.update(users)
      .set({ deletedAt: new Date() })
      .where(eq(users.id, userId));

    revalidatePath('/superadmin/users');
    return { success: 'User suspended' };
  } catch (error: any) {
    return { error: error.message || 'Failed to suspend user' };
  }
}

export async function unsuspendUser(userId: number): Promise<ActionState> {
  try {
    await verifyAdmin();

    await db.update(users)
      .set({ deletedAt: null })
      .where(eq(users.id, userId));

    revalidatePath('/superadmin/users');
    return { success: 'User reactivated' };
  } catch (error: any) {
    return { error: error.message || 'Failed to reactivate user' };
  }
}

export async function resetUserPassword(userId: number, newPassword: string): Promise<ActionState> {
  try {
    await verifyAdmin();

    if (newPassword.length < 8) {
      return { error: 'Password must be at least 8 characters.' };
    }

    const passwordHash = await hashPassword(newPassword);
    await db.update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, userId));

    revalidatePath('/superadmin/users');
    return { success: 'Password reset successfully' };
  } catch (error: any) {
    return { error: error.message || 'Failed to reset password' };
  }
}

export async function deleteTeam(teamId: number): Promise<ActionState> {
  try {
    await verifyAdmin();

    if (teamId === 1) {
      return { error: 'Cannot delete the system admin team.' };
    }

    await db.delete(teamMembers).where(eq(teamMembers.teamId, teamId));
    await db.delete(activityLogs).where(eq(activityLogs.teamId, teamId));
    await db.delete(invitations).where(eq(invitations.teamId, teamId));

    await db.delete(teams).where(eq(teams.id, teamId));

    revalidatePath('/superadmin/teams');
    return { success: 'Team deleted successfully' };
  } catch (error: any) {
    console.error('Delete team error:', error);
    return { error: error.message || 'Failed to delete team' };
  }
}

export async function upsertPlan(prevState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await verifyAdmin();

    const id = formData.get('id') as string;

    const rawAmount = parseFloat(formData.get('amount') as string || '0');
    const amountInCents = Math.round(rawAmount * 100);

    const rawData = {
      name: formData.get('name'),
      description: formData.get('description'),
      amount: amountInCents,
      interval: formData.get('interval'),
      trialDays: formData.get('trialDays'),
      maxUsers: formData.get('maxUsers'),
      maxContacts: formData.get('maxContacts'),
      maxInstances: formData.get('maxInstances'),
      maxStorageMb: formData.get('maxStorageMb') || 0,
      maxToken: formData.get('maxToken') || 0,
      isAiEnabled: formData.get('isAiEnabled') === 'on',
      isFlowBuilderEnabled: formData.get('isFlowBuilderEnabled') === 'on',
      isCampaignsEnabled: formData.get('isCampaignsEnabled') === 'on',
      isTemplatesEnabled: formData.get('isTemplatesEnabled') === 'on',
      isWooCommerceEnabled: formData.get('isWooCommerceEnabled') === 'on',
      isDripCampaignsEnabled: formData.get('isDripCampaignsEnabled') === 'on',
    };

    const validated = planSchema.safeParse(rawData);

    if (!validated.success) {
      return { error: validated.error.issues[0].message };
    }

    const { name, description, amount, interval } = validated.data;
    let stripeProductId = '';
    let stripePriceId = '';
    let razorpayProductId = '';
    let razorpayPriceId = '';

    try {
      if (id) {
        const existingPlan = await db.query.plans.findFirst({
          where: eq(plans.id, parseInt(id))
        });

        if (!existingPlan) return { error: 'Plan not found' };

        await stripe.products.update(existingPlan.stripeProductId, {
          name: name,
          description: description || undefined,
        });

        stripeProductId = existingPlan.stripeProductId;

        if (existingPlan.amount !== amount || existingPlan.interval !== interval) {
          const newPrice = await stripe.prices.create({
            product: stripeProductId,
            unit_amount: amount,
            currency: 'inr',
            recurring: { interval: interval as 'month' | 'year' },
          });
          stripePriceId = newPrice.id;
        } else {
          stripePriceId = existingPlan.stripePriceId;
        }

      } else {
        const product = await stripe.products.create({
          name: name,
          description: description || undefined,
        });
        stripeProductId = product.id;

        const price = await stripe.prices.create({
          product: product.id,
          unit_amount: amount,
          currency: 'inr',
          recurring: { interval: interval as 'month' | 'year' },
        });
        stripePriceId = price.id;
      }
    } catch (error: any) {
      console.warn('Stripe operation failed (using mock data):', error.message);
      // Fallback to mock data if Stripe fails (e.g. invalid key in dev)
      if (!stripeProductId) stripeProductId = `prod_mock_${Date.now()}`;
      if (!stripePriceId) stripePriceId = `price_mock_${Date.now()}`;
    }

    try {
      if (id) {
        const existingPlan = await db.query.plans.findFirst({
          where: eq(plans.id, parseInt(id))
        });

        razorpayProductId = existingPlan?.razorpayProductId || `prod_rzp_mock_${Date.now()}`;

        if (existingPlan && (existingPlan.amount !== amountInCents || existingPlan.interval !== interval)) {
          const rzpPlan = await razorpay.plans.create({
            period: interval === 'month' ? 'monthly' : 'yearly',
            interval: 1,
            item: {
              name: name,
              amount: amountInCents,
              currency: 'INR',
              description: description || undefined
            }
          });
          razorpayPriceId = rzpPlan.id;
        } else {
          razorpayPriceId = existingPlan?.razorpayPriceId || `plan_rzp_mock_${Date.now()}`;
        }
      } else {
        const rzpPlan = await razorpay.plans.create({
          period: interval === 'month' ? 'monthly' : 'yearly',
          interval: 1,
          item: {
            name: name,
            amount: amountInCents,
            currency: 'INR',
            description: description || undefined
          }
        });
        // @ts-ignore
        razorpayProductId = rzpPlan.item?.id || `prod_rzp_mock_${Date.now()}`;
        razorpayPriceId = rzpPlan.id;
      }
    } catch (error: any) {
      console.warn('Razorpay operation failed (using mock data):', error.message);
      if (!razorpayProductId) razorpayProductId = `prod_rzp_mock_${Date.now()}`;
      if (!razorpayPriceId) razorpayPriceId = `plan_rzp_mock_${Date.now()}`;
    }

    const dataToSave = {
      ...validated.data,
      amount: amountInCents,
      stripeProductId,
      stripePriceId,
      razorpayProductId,
      razorpayPriceId,
      updatedAt: new Date(),
    };

    if (id) {
      await db.update(plans)
        .set(dataToSave)
        .where(eq(plans.id, parseInt(id)));
    } else {
      await db.insert(plans).values(dataToSave);
    }

  } catch (error: any) {
    return { error: error.message };
  }

  revalidatePath('/superadmin/plans');
  redirect('/superadmin/plans');
}

export async function deletePlan(planId: number): Promise<ActionState> {
  try {
    await verifyAdmin();

    if (planId === 1) {
      return { error: 'Cannot delete the default system plan.' };
    }

    const teamsUsingPlan = await db.query.teams.findFirst({
      where: eq(teams.planId, planId)
    });

    if (teamsUsingPlan) {
      return { error: 'Cannot delete this plan because it is assigned to one or more teams.' };
    }

    const plan = await db.query.plans.findFirst({ where: eq(plans.id, planId) });
    if (plan?.stripeProductId) {
      try {
        await stripe.products.update(plan.stripeProductId, { active: false });
      } catch (e) {
        console.error(e);
      }
    }

    await db.delete(plans).where(eq(plans.id, planId));
    revalidatePath('/superadmin/plans');
    return { success: 'Plan deleted successfully' };
  } catch (error: any) {
    return { error: error.message || 'Failed to delete plan' };
  }
}

export async function updateTeam(teamId: number, data: { popupAds?: boolean; block?: boolean }): Promise<ActionState> {
  try {
    await verifyAdmin();

    await db.update(teams)
      .set(data)
      .where(eq(teams.id, teamId));

    revalidatePath('/superadmin/teams');
    return { success: 'Team updated successfully' };
  } catch (error: any) {
    return { error: error.message || 'Failed to update team' };
  }
}

export async function editTeam(prevState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await verifyAdmin();

    const teamId = parseInt(formData.get('id') as string);
    const name = formData.get('name') as string;
    const planId = formData.get('planId') as string;
    const subscriptionStatus = formData.get('subscriptionStatus') as string;

    const selectedPlan = await db.query.plans.findFirst({
      where: eq(plans.id, parseInt(planId))
    });

    if (!selectedPlan) {
      return { error: 'Invalid plan selected' };
    }

    await db.update(teams)
      .set({
        name,
        planId: parseInt(planId),
        planName: selectedPlan.name,
        subscriptionStatus: subscriptionStatus as any,
        updatedAt: new Date(),
      })
      .where(eq(teams.id, teamId));

  } catch (error: any) {
    return { error: error.message || 'Failed to update team' };
  }

  revalidatePath('/superadmin/teams');
  redirect('/superadmin/teams');
}

// Same as editTeam but returns instead of calling redirect — safe to call from client dialogs
export async function editTeamDirect(teamId: number, data: { name: string; planId: string; subscriptionStatus: string }): Promise<ActionState> {
  try {
    await verifyAdmin();

    const selectedPlan = await db.query.plans.findFirst({
      where: eq(plans.id, parseInt(data.planId))
    });

    if (!selectedPlan) return { error: 'Invalid plan selected' };

    await db.update(teams)
      .set({
        name: data.name,
        planId: parseInt(data.planId),
        planName: selectedPlan.name,
        subscriptionStatus: data.subscriptionStatus as any,
        updatedAt: new Date(),
      })
      .where(eq(teams.id, teamId));

    revalidatePath('/superadmin/teams');
    return { success: 'Team updated successfully' };
  } catch (error: any) {
    return { error: error.message || 'Failed to update team' };
  }
}