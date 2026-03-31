import { NextRequest, NextResponse } from 'next/server';
import { getUser } from '@/lib/db/queries';
import { db } from '@/lib/db/drizzle';
import { users } from '@/lib/db/schema';
import { authenticator } from 'otplib';
import { encrypt } from '@/lib/encrypt';
import { eq } from 'drizzle-orm';

/**
 * POST /api/superadmin/2fa/verify
 * Body: { secret: string; otp: string }
 * Verifies the OTP against the provided secret.
 * If valid, stores the encrypted secret and enables 2FA for the super admin.
 */
export async function POST(req: NextRequest) {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { secret, otp } = body;

    if (!secret || !otp) {
        return NextResponse.json({ error: 'Secret and OTP are required' }, { status: 400 });
    }

    const isValid = authenticator.verify({ token: otp, secret });

    if (!isValid) {
        return NextResponse.json({ error: 'Invalid OTP code. Please try again.' }, { status: 400 });
    }

    // Encrypt the secret before storing
    const encryptedSecret = encrypt(secret);

    await db
        .update(users)
        .set({
            twoFactorSecret: encryptedSecret,
            twoFactorEnabled: true,
            updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));

    return NextResponse.json({ success: true });
}
