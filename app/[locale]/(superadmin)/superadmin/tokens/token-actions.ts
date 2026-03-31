'use server';

import { db } from '@/lib/db/drizzle';
import { teams, whatsappTokenLogs } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { getUser } from '@/lib/db/queries';

async function verifyAdmin() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') throw new Error('Unauthorized');
    return user;
}

export type TokenActionResult = { success?: string; error?: string };

export async function addTokens(teamId: number, amount: number, note?: string): Promise<TokenActionResult> {
    try {
        await verifyAdmin();
        if (amount <= 0) return { error: 'Amount must be positive' };

        const existing = await db.query.teams.findFirst({ where: eq(teams.id, teamId) });

        if (existing) {
            await db.update(teams)
                .set({
                    totalTokens: existing.totalTokens + amount,
                    updatedAt: new Date(),
                })
                .where(eq(teams.id, teamId));
        } else {
            return { error: 'Team not found' };
        }

        // Log the allocation
        await db.insert(whatsappTokenLogs).values({
            teamId,
            tokensUsed: -amount, // negative = credit
            messageType: 'admin_credit',
            adminNote: note || `Admin added ${amount} tokens`,
        });

        revalidatePath('/superadmin/tokens');
        return { success: `Added ${amount} tokens` };
    } catch (e: any) {
        return { error: e.message || 'Failed to add tokens' };
    }
}

export async function removeTokens(teamId: number, amount: number, note?: string): Promise<TokenActionResult> {
    try {
        await verifyAdmin();
        if (amount <= 0) return { error: 'Amount must be positive' };

        const existing = await db.query.teams.findFirst({ where: eq(teams.id, teamId) });
        if (!existing) return { error: 'No token record found for this team' };

        const newBalance = Math.max(0, existing.totalTokens - amount);

        await db.update(teams)
            .set({ totalTokens: newBalance, updatedAt: new Date() })
            .where(eq(teams.id, teamId));

        await db.insert(whatsappTokenLogs).values({
            teamId,
            tokensUsed: amount,
            messageType: 'admin_debit',
            adminNote: note || `Admin removed ${amount} tokens`,
        });

        revalidatePath('/superadmin/tokens');
        return { success: `Removed ${amount} tokens` };
    } catch (e: any) {
        return { error: e.message || 'Failed to remove tokens' };
    }
}
