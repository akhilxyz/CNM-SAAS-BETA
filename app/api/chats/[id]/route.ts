import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db/drizzle';
import { teamMembers, chats } from '@/lib/db/schema';
import { getUser } from '@/lib/db/queries';
import { eq, and } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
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

        const { id } = await params;
        const searchParams = request.nextUrl.searchParams;
        const instanceId = searchParams.get('instanceId');

        let conditions = [
            eq(chats.teamId, userTeamMember.teamId),
            eq(chats.remoteJid, id)
        ];

        if (instanceId) {
            conditions.push(eq(chats.instanceId, parseInt(instanceId)));
        }

        const chatData = await db.query.chats.findFirst({
            where: and(...conditions),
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

        if (!chatData) {
            return NextResponse.json({ error: 'Chat not found' }, { status: 404 });
        }

        const contact = chatData.contact;
        if (!contact) {
            return NextResponse.json(chatData);
        }

        const formattedContact = {
            ...contact,
            tags: contact.contactTags.map((ct) => ct.tag),
        };

        // @ts-ignore
        delete formattedContact.contactTags;

        return NextResponse.json({
            ...chatData,
            contact: formattedContact
        });

    } catch (error: any) {
        console.error('Error fetching single chat:', error.message);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
