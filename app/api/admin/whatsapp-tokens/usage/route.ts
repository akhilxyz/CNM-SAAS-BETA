import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { teams, whatsappTokenLogs } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { eq, desc } from 'drizzle-orm';

/**
 * GET /api/admin/whatsapp-tokens/usage
 * Superadmin-only: returns WhatsApp token usage logs across all teams.
 */
export async function GET() {
  const user = await getUser();
  if (!user || user.role !== 'superadmin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const rows = await db
    .select({
      id: whatsappTokenLogs.id,
      teamId: whatsappTokenLogs.teamId,
      teamName: teams.name,
      tokensUsed: whatsappTokenLogs.tokensUsed,
      messageType: whatsappTokenLogs.messageType,
      toNumber: whatsappTokenLogs.toNumber,
      adminNote: whatsappTokenLogs.adminNote,
      createdAt: whatsappTokenLogs.createdAt,
    })
    .from(whatsappTokenLogs)
    .leftJoin(teams, eq(whatsappTokenLogs.teamId, teams.id))
    .orderBy(desc(whatsappTokenLogs.createdAt))
    .limit(1000);

  return NextResponse.json(rows);
}

