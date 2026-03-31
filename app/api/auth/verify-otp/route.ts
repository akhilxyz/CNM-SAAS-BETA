import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { users, ActivityType } from '@/lib/db/schema';
import { eq, and, gt } from 'drizzle-orm';
import { setSession } from '@/lib/auth/session';

export async function POST(req: NextRequest) {
    try {
        const contentType = req.headers.get('content-type') || '';
        let email: string, otp: string;

        if (contentType.includes('application/json')) {
            const body = await req.json();
            email = body.email;
            otp = body.otp;
        } else {
            const formData = await req.formData();
            email = formData.get('email') as string;
            otp = formData.get('otp') as string;
        }

        if (!email || !otp) {
            return NextResponse.json({ error: 'Email and OTP are required' }, { status: 400 });
        }

        // Find the user by email
        const [user] = await db
            .select()
            .from(users)
            .where(eq(users.email, email))
            .limit(1);

        if (!user) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 });
        }

        // Check OTP matches and is not expired
        if (user.otp !== otp || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
            return NextResponse.json({ error: 'Invalid or expired OTP' }, { status: 401 });
        }

        // Clear OTP fields
        await db
            .update(users)
            .set({
                otp: null,
                otpExpiresAt: null,
            })
            .where(eq(users.id, user.id));

        // Set the session
        await setSession(user);

        // Redirect to dashboard for form submissions, JSON for API calls
        if (!contentType.includes('application/json')) {
            return NextResponse.redirect(new URL('/dashboard', req.url));
        }

        return NextResponse.json({ success: true, message: 'OTP verified successfully' });
    } catch (error) {
        console.error('Error verifying OTP:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
