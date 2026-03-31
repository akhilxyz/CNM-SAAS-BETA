
import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { hashPassword } from '@/lib/auth/session';
import { sendNewPasswordEmail } from '@/lib/email';
import { z } from 'zod';

const forgotPasswordSchema = z.object({
    email: z.string().email(),
});

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { email } = forgotPasswordSchema.parse(body);

        const [user] = await db
            .select()
            .from(users)
            .where(eq(users.email, email))
            .limit(1);

        if (!user) {
            return NextResponse.json(
                { error: 'User with this email does not exist.' },
                { status: 404 }
            );
        }

        const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

        // Check if the user was updated recently (rate limit)
        // The requirement is: "limit next password only can be request after 10 min. don't use redis make it for now add check on date for now updated at"
        if (user.updatedAt > tenMinutesAgo) {
            const minutesLeft = Math.ceil(
                (user.updatedAt.getTime() + 10 * 60 * 1000 - Date.now()) / 60000
            );
            return NextResponse.json(
                {
                    error: `Please wait ${minutesLeft} minute(s) before requesting a new password again.`,
                },
                { status: 429 }
            );
        }

        // Generate a new random password
        // 8 characters alphanumeric
        const newPassword = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-2);

        // Hash the new password
        const passwordHash = await hashPassword(newPassword);

        // Update the user's password and updatedAt timestamp
        await db
            .update(users)
            .set({
                passwordHash: passwordHash,
                updatedAt: new Date(),
            })
            .where(eq(users.id, user.id));

        // Send the new password via email
        await sendNewPasswordEmail(email, newPassword);

        return NextResponse.json({
            success: true,
            message: 'A new password has been sent to your email.',
        });
    } catch (error) {
        console.error('Forgot Password API Error:', error);

        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: 'Invalid email address.' },
                { status: 400 }
            );
        }

        return NextResponse.json(
            { error: 'Something went wrong. Please try again later.' },
            { status: 500 }
        );
    }
}
