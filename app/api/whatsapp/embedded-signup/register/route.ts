import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { evolutionInstances } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { getUser } from '@/lib/db/queries';
import { getUserWithTeam } from '@/lib/db/queries';

const META_API_VERSION = 'v21.0';

/**
 * POST /api/whatsapp/embedded-signup/register
 * Submits the OTP PIN received via SMS to complete the WhatsApp phone number registration.
 */
export async function POST(req: NextRequest) {
    try {
        const user = await getUser();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const userWithTeam = await getUserWithTeam(user.id);
        if (!userWithTeam?.teamId) {
            return NextResponse.json({ error: 'No team found' }, { status: 400 });
        }

        const { instanceId, pin } = await req.json();
        if (!instanceId || !pin) {
            return NextResponse.json({ error: 'instanceId and pin are required' }, { status: 400 });
        }

        // Fetch the instance
        const instance = await db.query.evolutionInstances.findFirst({
            where: and(
                eq(evolutionInstances.id, parseInt(instanceId)),
                eq(evolutionInstances.teamId, userWithTeam.teamId)
            )
        });

        if (!instance) {
            return NextResponse.json({ error: 'Instance not found' }, { status: 404 });
        }

        if (!instance.metaPhoneNumberId || !instance.metaToken) {
            return NextResponse.json({ error: 'Instance missing Meta details' }, { status: 400 });
        }

        // Register the number with the pin
        const res = await fetch(`https://graph.facebook.com/${META_API_VERSION}/${instance.metaPhoneNumberId}/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${instance.metaToken}`
            },
            body: JSON.stringify({
                messaging_product: 'whatsapp',
                pin: pin
            })
        });

        const data = await res.json();

        if (!res.ok) {
            return NextResponse.json({ error: data?.error?.message || 'Failed to verify OTP with Meta' }, { status: res.status });
        }

        return NextResponse.json({ success: true, data });
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
