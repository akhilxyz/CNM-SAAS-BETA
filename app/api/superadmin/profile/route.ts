import { NextRequest, NextResponse } from 'next/server';
import { getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { users } from '@/lib/db/schema';
import { hashPassword, comparePasswords } from '@/lib/auth/session';
import { eq } from 'drizzle-orm';

async function requireSuperAdmin() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') return null;
    return user;
}

/**
 * GET /api/superadmin/profile
 * Returns the super admin's name, email, and 2FA status.
 */
export async function GET() {
    const user = await requireSuperAdmin();
    if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    return NextResponse.json({
        profile: {
            id: user.id,
            name: user.name,
            email: user.email,
            twoFactorEnabled: user.twoFactorEnabled,
        },
    });
}

/**
 * PATCH /api/superadmin/profile
 * Body: { name?, email?, oldPassword?, newPassword? }
 * Updates name/email. If password fields present, validates old password first.
 */
export async function PATCH(req: NextRequest) {
    const user = await requireSuperAdmin();
    if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json();
    const { name, email, oldPassword, newPassword } = body;

    const updateData: Partial<{ name: string; email: string; passwordHash: string; updatedAt: Date }> = {
        updatedAt: new Date(),
    };

    if (name !== undefined && name.trim()) {
        updateData.name = name.trim();
    }

    if (email !== undefined && email.trim()) {
        // Check uniqueness
        const existing = await db
            .select()
            .from(users)
            .where(eq(users.email, email.trim()))
            .limit(1);
        if (existing.length > 0 && existing[0].id !== user.id) {
            return NextResponse.json({ error: 'Email already in use' }, { status: 400 });
        }
        updateData.email = email.trim();
    }

    if (oldPassword || newPassword) {
        if (!oldPassword || !newPassword) {
            return NextResponse.json(
                { error: 'Both old password and new password are required' },
                { status: 400 }
            );
        }
        const isValid = await comparePasswords(oldPassword, user.passwordHash);
        if (!isValid) {
            return NextResponse.json({ error: 'Old password is incorrect' }, { status: 400 });
        }
        if (newPassword.length < 8) {
            return NextResponse.json({ error: 'New password must be at least 8 characters' }, { status: 400 });
        }
        updateData.passwordHash = await hashPassword(newPassword);
    }

    await db.update(users).set(updateData).where(eq(users.id, user.id));

    return NextResponse.json({ success: true });
}
