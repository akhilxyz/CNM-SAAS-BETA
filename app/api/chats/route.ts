import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { teamMembers, chats, contacts, contactTags } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { eq, desc, sql, and, or, ilike, gt, inArray, notInArray } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userTeamMember = await db.query.teamMembers.findFirst({
      where: eq(teamMembers.userId, user.id),
      columns: { teamId: true }
    });

    if (!userTeamMember) {
      return NextResponse.json({ error: 'User is not part of any team' }, { status: 404 });
    }

    const searchParams = request.nextUrl.searchParams;
    const pageStr = searchParams.get('page');
    const limitStr = searchParams.get('limit');

    // Filters
    const q = searchParams.get('q');
    const tab = searchParams.get('tab');
    const funnelStageId = searchParams.get('funnelStageId');
    const agentId = searchParams.get('agentId');
    const tagId = searchParams.get('tagId');
    const instanceId = searchParams.get('instanceId');

    // Base conditions
    let conditions: any[] = [eq(chats.teamId, userTeamMember.teamId)];

    if (instanceId) {
      conditions.push(eq(chats.instanceId, parseInt(instanceId)));
    }

    if (tab === 'unread') {
      conditions.push(gt(chats.unreadCount, 0));
    }

    // Exclude chats associated with blocked contacts
    const blockedContacts = await db.query.contacts.findMany({
      where: and(eq(contacts.teamId, userTeamMember.teamId), eq(contacts.isBlocked, true)),
      columns: { chatId: true }
    });
    const blockedChatIds = blockedContacts.map(c => c.chatId).filter(id => id !== null) as number[];
    if (blockedChatIds.length > 0) {
      conditions.push(notInArray(chats.id, blockedChatIds));
    }

    // Advanced relational filters (require querying contacts table first)
    // We fetch a list of valid chat IDs that match the filter, then apply `inArray` to the main chats query.
    // This is necessary because Drizzle doesn't support filtering the parent by a nested `with:` relation dynamically.
    let validChatIds: number[] | null = null;

    if (q || funnelStageId || agentId || tagId) {
      let hasContactFilters = !!funnelStageId || !!agentId || !!tagId;
      let contactConditions = [];

      contactConditions.push(eq(contacts.teamId, userTeamMember.teamId));

      if (funnelStageId) contactConditions.push(eq(contacts.funnelStageId, parseInt(funnelStageId)));
      if (agentId) contactConditions.push(eq(contacts.assignedUserId, parseInt(agentId)));

      let matchingChatIdsFromContacts: number[] = [];

      if (q) {
        const queryRaw = q.toLowerCase();
        const searchPattern = `%${queryRaw}%`;

        let matchingContactsQuery = db.select({ chatId: contacts.chatId }).from(contacts);

        let qConditions = [...contactConditions];

        let contactSearchQuery = matchingContactsQuery.where(
          and(...qConditions, ilike(contacts.name, searchPattern))
        );

        if (tagId) {
          contactSearchQuery = db.select({ chatId: contacts.chatId }).from(contacts)
            .innerJoin(contactTags, eq(contacts.id, contactTags.contactId))
            .where(and(eq(contactTags.tagId, parseInt(tagId)), ...qConditions, ilike(contacts.name, searchPattern)));
        }

        const exactContactMatches = await contactSearchQuery;
        matchingChatIdsFromContacts = exactContactMatches.map((r: any) => r.chatId).filter((id: number | null) => id !== null) as number[];

        let chatSearchCondition;
        if (hasContactFilters) {
          let baseFilteredContactQuery: any = db.select({ chatId: contacts.chatId }).from(contacts);
          if (tagId) {
            baseFilteredContactQuery = baseFilteredContactQuery
              .innerJoin(contactTags, eq(contacts.id, contactTags.contactId))
              .where(and(eq(contactTags.tagId, parseInt(tagId)), ...contactConditions));
          } else {
            baseFilteredContactQuery = baseFilteredContactQuery.where(and(...contactConditions));
          }
          const baseMatches = await baseFilteredContactQuery;
          const validFilteredChatIds = baseMatches.map((r: any) => r.chatId).filter((id: number | null) => id !== null) as number[];

          if (validFilteredChatIds.length > 0) {
            chatSearchCondition = and(
              inArray(chats.id, validFilteredChatIds),
              or(
                ilike(chats.name, searchPattern),
                ilike(chats.remoteJid, searchPattern),
                ilike(chats.pushName, searchPattern),
                matchingChatIdsFromContacts.length > 0 ? inArray(chats.id, matchingChatIdsFromContacts) : sql`false`
              )
            );
          } else {
            chatSearchCondition = sql`false`;
          }
        } else {
          chatSearchCondition = or(
            ilike(chats.name, searchPattern),
            ilike(chats.remoteJid, searchPattern),
            ilike(chats.pushName, searchPattern),
            matchingChatIdsFromContacts.length > 0 ? inArray(chats.id, matchingChatIdsFromContacts) : sql`false`
          );
        }
        conditions.push(chatSearchCondition as any);

      } else {
        let matchingContactsQuery: any = db.select({ chatId: contacts.chatId }).from(contacts);

        if (tagId) {
          matchingContactsQuery = db.select({ chatId: contacts.chatId })
            .from(contacts)
            .innerJoin(contactTags, eq(contacts.id, contactTags.contactId))
            .where(and(eq(contactTags.tagId, parseInt(tagId)), ...contactConditions));
        } else if (contactConditions.length > 0) {
          matchingContactsQuery = matchingContactsQuery.where(and(...contactConditions));
        }

        const matchingContactRows = await matchingContactsQuery;
        matchingChatIdsFromContacts = matchingContactRows.map((r: any) => r.chatId).filter((id: number | null) => id !== null) as number[];

        if (matchingChatIdsFromContacts.length > 0) {
          conditions.push(inArray(chats.id, matchingChatIdsFromContacts));
        } else {
          conditions.push(sql`false`);
        }
      }
    }

    const isPaginated = pageStr !== null;
    const page = isPaginated ? parseInt(pageStr) : 1;
    // Kanban relies on everything falling back to 1000 for columns
    const limit = limitStr ? parseInt(limitStr) : (isPaginated ? 50 : 1000);
    const offset = isPaginated ? (page - 1) * limit : 0;

    const teamChats = await db.query.chats.findMany({
      where: and(...conditions),
      orderBy: [sql`${chats.lastMessageTimestamp} desc nulls last`],
      limit: limit,
      offset: offset,
      with: {
        contact: {
          columns: {
            id: true,
            name: true,
            notes: true,
            showTimeInStage: true,
          },
          with: {
            funnelStage: {
              columns: { id: true, name: true, order: true, emoji: true }
            },
            assignedUser: {
              columns: { id: true, name: true, email: true }
            },
            contactTags: {
              with: {
                tag: {
                  columns: { id: true, name: true, color: true }
                }
              }
            }
          }
        }
      }
    });

    const formattedChats = teamChats.map((chat) => {
      const contact = chat.contact;

      if (!contact) {
        return chat;
      }

      const formattedContact = {
        ...contact,
        tags: contact.contactTags.map((ct) => ct.tag),
      };

      // @ts-ignore
      delete formattedContact.contactTags;

      return {
        ...chat,
        contact: formattedContact
      };
    });

    if (isPaginated) {
      return NextResponse.json({
        chats: formattedChats,
        nextCursor: teamChats.length === limit ? page + 1 : null
      });
    }

    return NextResponse.json(formattedChats);

  } catch (error: any) {
    console.error('Error fetching chats:', error.message);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}