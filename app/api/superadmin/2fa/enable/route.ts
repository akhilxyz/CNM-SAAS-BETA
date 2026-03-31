import { NextResponse } from 'next/server';
import { getUser } from '@/lib/db/queries';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';

/**
 * POST /api/superadmin/2fa/enable
 * Generates a TOTP secret and QR code for the super admin to scan.
 * Does NOT activate 2FA yet — user must verify with OTP first.
 */
export async function POST() {
    const user = await getUser();
    if (!user || user.role !== 'superadmin') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (user.twoFactorEnabled) {
        return NextResponse.json({ error: '2FA is already enabled' }, { status: 400 });
    }

    const appName = process.env.APP_NAME || 'WhatsSaaS';
    const secret = authenticator.generateSecret();

    const otpAuthUrl = authenticator.keyuri(user.email, appName, secret);

    // Generate QR code as base64 data URI
    const qrCodeDataUrl = await QRCode.toDataURL(otpAuthUrl);

    return NextResponse.json({
        secret,
        qrCodeDataUrl,
        otpAuthUrl,
    });
}
