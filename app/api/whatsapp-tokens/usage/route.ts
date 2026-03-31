import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { whatsappTokenLogs } from '@/lib/db/schema';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { eq, desc } from 'drizzle-orm';

/**
 * GET /api/whatsapp-tokens/usage
 * Returns WhatsApp token usage logs for the current team.
 */
export async function GET(req: any) {
  const user = await getUser();
  const team = await getTeamForUser();
  if (!user || !team) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const limit = Math.min(Number(searchParams.get('limit')) || 20, 100);
  const offset = Number(searchParams.get('offset')) || 0;

  const rows = await db
    .select({
      id: whatsappTokenLogs.id,
      tokensUsed: whatsappTokenLogs.tokensUsed,
      messageType: whatsappTokenLogs.messageType,
      toNumber: whatsappTokenLogs.toNumber,
      adminNote: whatsappTokenLogs.adminNote,
      createdAt: whatsappTokenLogs.createdAt,
    })
    .from(whatsappTokenLogs)
    .where(eq(whatsappTokenLogs.teamId, team.id))
    .orderBy(desc(whatsappTokenLogs.createdAt))
    .limit(limit)
    .offset(offset);

  return NextResponse.json(rows);
}

