
import { NextResponse, NextRequest } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { getTeamForUser, getUser } from '@/lib/db/queries';
import { ActivityType, chats, contacts, contactTags, evolutionInstances } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { logActivity } from '@/lib/db/activity';
import { enforceLimit } from '@/lib/limits';
import { triggerDripCampaignsForTag, triggerDripCampaignsForNewContact } from '@/lib/drip/drip-triggers';

export async function POST(request: NextRequest) {
  try {
    const team = await getTeamForUser();
    const user = await getUser();
    if (!team || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    try {
      await enforceLimit(team.id, 'contacts');
    } catch (e: any) {
      return NextResponse.json({ error: e.message }, { status: 403 });
    }

    const body = await request.json();
    const {
      phone,
      instanceId,
      name,
      assignedUserId,
      funnelStageId,
      notes,
      tagIds
    } = body;

    // Support legacy 'jid' payload or new 'phone'
    let targetPhone = phone;
    let targetJid = body.jid;

    if (!targetJid && !targetPhone) {
      return NextResponse.json({ error: 'Phone or JID is required' }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    // Normalize JID
    if (!targetJid && targetPhone) {
      targetPhone = targetPhone.replace(/\D/g, '');
      if (targetPhone.length > 0) {
        targetJid = targetPhone + '@s.whatsapp.net';
      }
    }

    if (!targetJid) {
      return NextResponse.json({ error: 'Invalid phone number' }, { status: 400 });
    }


    let chat = await db.query.chats.findFirst({
      where: and(
        eq(chats.teamId, team.id),
        eq(chats.remoteJid, targetJid)
      ),
      columns: { id: true }
    });

    if (!chat) {
      // Create chat if it doesn't exist
      // We need an instance ID. If not provided, try to find one from the team.
      let selectedInstanceId = instanceId;
      if (!selectedInstanceId) {
        const anyInstance = await db.query.evolutionInstances.findFirst({
          where: eq(evolutionInstances.teamId, team.id),
          columns: { id: true }
        });
        selectedInstanceId = anyInstance?.id;
      }

      const [newChat] = await db.insert(chats).values({
        teamId: team.id,
        remoteJid: targetJid,
        name: name,
        instanceId: selectedInstanceId || null,
        unreadCount: 0,
        lastMessageTimestamp: new Date(), // Set a timestamp so it appears? Or null.
      }).returning({ id: chats.id });
      chat = newChat;
    }

    if (!chat) {
      return NextResponse.json({ error: 'Failed to create or find chat' }, { status: 500 });
    }

    // Check if contact already exists for this chat
    const existingContact = await db.query.contacts.findFirst({
      where: eq(contacts.chatId, chat.id)
    });

    if (existingContact) {
      return NextResponse.json({ error: 'Contact already exists for this number' }, { status: 409 });
    }


    let newContact: any;

    await db.transaction(async (tx) => {

      const [insertedContact] = await tx.insert(contacts)
        .values({
          teamId: team.id,
          chatId: chat.id,
          name: name,
          assignedUserId: assignedUserId || null,
          funnelStageId: funnelStageId || null,
          notes: notes || null,
          updatedAt: new Date()
        })
        .returning();

      newContact = insertedContact;
      await logActivity(team.id, user.id, ActivityType.CREATE_CONTACT);

      if (tagIds && Array.isArray(tagIds) && tagIds.length > 0) {
        const tagsToInsert = tagIds.map((tagId: number) => ({
          contactId: newContact.id,
          tagId: tagId,
        }));
        await tx.insert(contactTags).values(tagsToInsert);
      }
    });

    // Fire contact created drip campaigns
    triggerDripCampaignsForNewContact(team.id, newContact.id).catch(console.error);

    if (tagIds && Array.isArray(tagIds) && tagIds.length > 0) {
      for (const tagId of tagIds) {
        triggerDripCampaignsForTag(team.id, newContact.id, tagId).catch(console.error);
      }
    }
    const finalContact = await db.query.contacts.findFirst({
      where: eq(contacts.id, newContact.id),
      with: {
        assignedUser: { columns: { id: true, name: true, email: true } },
        funnelStage: true,
        contactTags: { with: { tag: true } }
      }
    });

    const formattedContact = {
      ...finalContact,
      tags: finalContact?.contactTags.map(ct => ct.tag) || []
    };
    delete (formattedContact as any).contactTags;

    return NextResponse.json(formattedContact, { status: 201 });

  } catch (error: any) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'This contact has already been saved' }, { status: 409 });
    }
    console.error('Error creating contact:', error.message);
    return NextResponse.json({ error: 'Internal server error: ' + error.message }, { status: 500 });
  }
}