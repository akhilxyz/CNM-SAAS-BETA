import { NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser } from '@/lib/db/queries';
import { contacts } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const team = await getTeamForUser();
    if (!team) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q');
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? parseInt(limitParam, 10) : 50;
    const pageParam = searchParams.get('page');
    const page = pageParam ? parseInt(pageParam, 10) : 1;
    const tagName = searchParams.get('tagName'); // e.g. 'woocommerce'

    let teamContacts = await db.query.contacts.findMany({
      where: eq(contacts.teamId, team.id),
      orderBy: [desc(contacts.updatedAt)],
      with: {
        assignedUser: {
          columns: { id: true, name: true, email: true }
        },
        funnelStage: true,
        chat: {
          columns: { remoteJid: true, profilePicUrl: true }
        },
        contactTags: {
          with: {
            tag: true
          }
        }
      }
    });

    // Filter by tag name if provided
    if (tagName) {
      const lowerTag = tagName.toLowerCase();
      teamContacts = teamContacts.filter(c =>
        c.contactTags.some(ct => ct.tag?.name?.toLowerCase() === lowerTag)
      );
    }

    if (q) {
      const lowerQ = q.toLowerCase();
      teamContacts = teamContacts.filter(c =>
        (c.name && c.name.toLowerCase().includes(lowerQ)) ||
        (c.chat?.remoteJid && c.chat.remoteJid.includes(lowerQ))
      );
    }

    const totalCount = teamContacts.length;
    const paginatedContacts = teamContacts.slice((page - 1) * limit, page * limit);

    const formatted = paginatedContacts.map(c => ({
      ...c,
      tags: c.contactTags.map(ct => ct.tag),
      profilePicUrl: c.chat?.profilePicUrl,
      phone: c.chat?.remoteJid ? c.chat.remoteJid.split('@')[0] : (c as any).phone || ''
    }));

    const nextCursor = page * limit < totalCount ? page + 1 : null;

    return NextResponse.json({ contacts: formatted, nextCursor });

  } catch (error: any) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}