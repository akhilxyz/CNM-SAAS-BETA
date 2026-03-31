import { NextRequest, NextResponse } from 'next/server';
import { getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { users } from '@/lib/db/schema';
import { comparePasswords } from '@/lib/auth/session';
import { eq } from 'drizzle-orm';

/**
 * POST /api/superadmin/2fa/disable
 * Body: { password: string }
 * Requires password confirmation before disabling 2FA.
 * Clears twoFactorSecret and sets twoFactorEnabled = false.
 */
export async function POST(req: NextRequest) {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (!user.twoFactorEnabled) {
        return NextResponse.json({ error: '2FA is not currently enabled' }, { status: 400 });
    }

    const body = await req.json();
    const { password } = body;

    if (!password) {
        return NextResponse.json({ error: 'Password is required to disable 2FA' }, { status: 400 });
    }

    const isValid = await comparePasswords(password, user.passwordHash);
    if (!isValid) {
        return NextResponse.json({ error: 'Incorrect password' }, { status: 400 });
    }

    await db
        .update(users)
        .set({
            twoFactorSecret: null,
            twoFactorEnabled: false,
            updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));

    return NextResponse.json({ success: true });
}
