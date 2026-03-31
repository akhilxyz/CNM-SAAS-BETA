import { NextResponse } from 'next/server';
import { getBranding } from '@/lib/db/queries/branding';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
    try {
        const branding = await getBranding();
        return NextResponse.json(branding || {});
    } catch (error) {
        console.error('Failed to fetch branding:', error);
        return NextResponse.json({ error: 'Failed to fetch branding' }, { status: 500 });
    }
}
