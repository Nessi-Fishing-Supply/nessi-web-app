import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { signMessageImages } from '@/features/messaging/services/message-images-server';
import { threadAccessServer } from '@/features/blocks/services/trade-access-server';
import { coverFocus } from '@/features/listings/utils/photo-focus';
import type { Json } from '@/types/database';
import type {
  CreateThreadResult,
  MessageThread,
  ThreadType,
  ThreadWithParticipants,
  ThreadListingDetails,
  ParticipantRole,
  ParticipantContextType,
} from '@/features/messaging/types/thread';
import type { MessageType, MessageWithSender } from '@/features/messaging/types/message';
import { orderParticipantsForViewer } from '@/features/messaging/utils/thread-counterpart';

/**
 * Reads run as the signed-in member, so row level security decides what they can see
 * (`can_access_thread()`: their own threads and their shops' threads, with every participant of
 * those threads). Writes run with the service role, and only after the function has confirmed the
 * caller may make them — the tables have no INSERT policies for members by design.
 */

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/** True when the signed-in member can read this thread (a participant, or staff of its shop). */
async function canAccessThread(supabase: ServerClient, threadId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('message_thread_participants')
    .select('id')
    .eq('thread_id', threadId)
    .limit(1);
  if (error) throw new Error(`Couldn’t verify thread participant: ${error.message}`);
  return (data ?? []).length > 0;
}

async function buildThreadsWithParticipants(
  supabase: Awaited<ReturnType<typeof createClient>>,
  threads: MessageThread[],
  userId: string,
  context?: { type: 'member' } | { type: 'shop'; shopId: string },
): Promise<ThreadWithParticipants[]> {
  if (threads.length === 0) return [];

  const threadIds = threads.map((t) => t.id);

  const { data: participants, error: participantsError } = await supabase
    .from('message_thread_participants')
    .select('*, members(id, first_name, last_name, avatar_url, slug, last_seen_at)')
    .in('thread_id', threadIds);

  if (participantsError) {
    throw new Error(`Couldn’t get thread participants: ${participantsError.message}`);
  }

  // Collect shop context_ids and batch fetch shop details
  const shopContextIds = [
    ...new Set(
      (participants ?? []).filter((p) => p.context_type === 'shop').map((p) => p.context_id),
    ),
  ];

  const shopsByIdMap = new Map<
    string,
    { id: string; shop_name: string; avatar_url: string | null; slug: string | null }
  >();
  if (shopContextIds.length > 0) {
    const { data: shops } = await supabase
      .from('shops')
      .select('id, shop_name, avatar_url, slug')
      .in('id', shopContextIds);

    for (const s of shops ?? []) {
      shopsByIdMap.set(s.id, s);
    }
  }

  const participantsByThread = new Map<string, typeof participants>();
  for (const p of participants ?? []) {
    const existing = participantsByThread.get(p.thread_id) ?? [];
    existing.push(p);
    participantsByThread.set(p.thread_id, existing);
  }

  // Fetch listing details for threads that reference a listing
  const listingIds = [...new Set(threads.map((t) => t.listing_id).filter(Boolean) as string[])];
  const listingsByIdMap = new Map<string, ThreadListingDetails>();
  if (listingIds.length > 0) {
    const { data: listings } = await supabase
      .from('listings')
      .select(
        'id, title, price_cents, condition, cover_photo_url, cover_focal_x, cover_focal_y, status, deleted_at',
      )
      .in('id', listingIds);

    for (const l of listings ?? []) {
      listingsByIdMap.set(l.id, {
        id: l.id,
        title: l.title,
        price_cents: l.price_cents,
        image_url: l.cover_photo_url ?? null,
        image_focus: coverFocus(l),
        condition: l.condition ?? null,
        status: l.status ?? null,
        deleted_at: l.deleted_at ?? null,
      });
    }
  }

  return threads.map((thread) => {
    const threadParticipants = participantsByThread.get(thread.id) ?? [];

    const myParticipant =
      context?.type === 'shop'
        ? threadParticipants.find(
            (p) => p.context_type === 'shop' && p.context_id === context.shopId,
          )
        : threadParticipants.find((p) => p.member_id === userId);

    return {
      ...thread,
      // Counterpart first: in a shop's inbox the buyer, in the buyer's the shop (verify-seller #5).
      participants: orderParticipantsForViewer(threadParticipants, userId, context).map((p) => {
        const memberData = p.members as {
          id: string;
          first_name: string;
          last_name: string;
          avatar_url: string | null;
          slug: string | null;
          last_seen_at: string | null;
        } | null;

        return {
          id: p.id,
          thread_id: p.thread_id,
          member_id: p.member_id,
          role: p.role,
          joined_at: p.joined_at,
          last_read_at: p.last_read_at,
          unread_count: p.unread_count,
          is_blocked: p.is_blocked,
          context_type: p.context_type as ParticipantContextType,
          context_id: p.context_id,
          member: {
            id: memberData?.id ?? p.member_id,
            first_name: memberData?.first_name ?? '',
            last_name: memberData?.last_name ?? '',
            avatar_url: memberData?.avatar_url ?? null,
            slug: memberData?.slug ?? null,
            last_seen_at: memberData?.last_seen_at ?? null,
          },
          shop: p.context_type === 'shop' ? (shopsByIdMap.get(p.context_id) ?? null) : null,
        };
      }),
      my_unread_count: myParticipant?.unread_count ?? 0,
      listing: thread.listing_id ? (listingsByIdMap.get(thread.listing_id) ?? null) : null,
    };
  });
}

export async function getThreadsServer(
  userId: string,
  type?: ThreadType,
  context?: { type: 'member' } | { type: 'shop'; shopId: string },
): Promise<ThreadWithParticipants[]> {
  const supabase = await createClient();

  let participantQuery = supabase.from('message_thread_participants').select('thread_id');

  if (context?.type === 'shop') {
    participantQuery = participantQuery.eq('context_type', 'shop').eq('context_id', context.shopId);
  } else {
    participantQuery = participantQuery.eq('context_type', 'member').eq('member_id', userId);
  }

  const { data: myParticipantRows, error: participantError } = await participantQuery;

  if (participantError) {
    throw new Error(`Couldn’t get threads: ${participantError.message}`);
  }

  if (!myParticipantRows || myParticipantRows.length === 0) return [];

  const threadIds = myParticipantRows.map((p) => p.thread_id);

  const { data: blockerIds, error: blockError } = await supabase
    .from('member_blocks')
    .select('blocker_id')
    .eq('blocked_id', userId);

  if (blockError) {
    throw new Error(`Couldn’t check blocks: ${blockError.message}`);
  }

  const blockerSet = new Set((blockerIds ?? []).map((b) => b.blocker_id));

  let query = supabase
    .from('message_threads')
    .select('*')
    .in('id', threadIds)
    .eq('status', 'active')
    .order('last_message_at', { ascending: false, nullsFirst: false });

  if (type) {
    query = query.eq('type', type);
  }

  const { data: threads, error: threadsError } = await query;

  if (threadsError) {
    throw new Error(`Couldn’t get threads: ${threadsError.message}`);
  }

  if (!threads || threads.length === 0) return [];

  const allThreads = await buildThreadsWithParticipants(
    supabase,
    threads as MessageThread[],
    userId,
    context,
  );

  // A conversation with someone who blocked this member leaves the inbox — unless an order
  // between them is still in flight: that conversation stays reachable until the order finishes.
  const kept: ThreadWithParticipants[] = [];
  for (const thread of allThreads) {
    const otherParticipants = thread.participants.filter((p) => p.member_id !== userId);
    if (!otherParticipants.some((p) => blockerSet.has(p.member_id))) {
      kept.push(thread);
      continue;
    }
    const access = await threadAccessServer({
      actorId: userId,
      actorContext: context ?? { type: 'member' },
      threadType: thread.type,
      participants: thread.participants,
    });
    if (access.state === 'order_only') kept.push(thread);
  }
  return kept;
}

export async function getThreadByIdServer(
  userId: string,
  threadId: string,
  context?: { type: 'member' } | { type: 'shop'; shopId: string },
): Promise<ThreadWithParticipants | null> {
  const supabase = await createClient();

  let participantVerifyQuery = supabase
    .from('message_thread_participants')
    .select('id')
    .eq('thread_id', threadId);

  if (context?.type === 'shop') {
    participantVerifyQuery = participantVerifyQuery
      .eq('context_type', 'shop')
      .eq('context_id', context.shopId);
  } else {
    participantVerifyQuery = participantVerifyQuery
      .eq('context_type', 'member')
      .eq('member_id', userId);
  }

  const { data: myParticipant, error: participantError } =
    await participantVerifyQuery.maybeSingle();

  if (participantError) {
    throw new Error(`Couldn’t verify thread participant: ${participantError.message}`);
  }

  if (!myParticipant) return null;

  const { data: thread, error: threadError } = await supabase
    .from('message_threads')
    .select('*')
    .eq('id', threadId)
    .single();

  if (threadError) {
    throw new Error(`Couldn’t get thread: ${threadError.message}`);
  }

  const results = await buildThreadsWithParticipants(
    supabase,
    [thread as MessageThread],
    userId,
    context,
  );
  const built = results[0];
  if (!built) return null;

  // A block either way between the two sides ends the conversation for both — except the one
  // about an order still in flight, which stays open for that order. The thread says only that
  // sending is unavailable (or limited to the order), never who blocked whom.
  const access = await threadAccessServer({
    actorId: userId,
    actorContext: context ?? { type: 'member' },
    threadType: built.type,
    participants: built.participants,
  });
  return {
    ...built,
    can_send: access.state !== 'closed',
    ...(access.state === 'order_only' ? { order_only: true } : {}),
  };
}

export async function createThreadServer(params: {
  type: ThreadType;
  createdBy: string;
  participantIds: string[];
  roles: ParticipantRole[];
  listingId?: string;
  shopId?: string;
  contextTypes?: ('member' | 'shop')[];
  contextIds?: string[];
}): Promise<CreateThreadResult> {
  const supabase = await createClient();

  // [B2] Inquiry duplicate check — find existing inquiry threads for the listing,
  // then verify whether the buyer is already a participant in any of them
  if (params.type === 'inquiry' && params.listingId) {
    const buyerIndex = params.roles.indexOf('buyer');
    const buyerId = buyerIndex >= 0 ? params.participantIds[buyerIndex] : params.createdBy;

    const { data: existingThreads, error: lookupError } = await supabase
      .from('message_threads')
      .select('id')
      .eq('listing_id', params.listingId)
      .eq('type', 'inquiry');

    if (lookupError) {
      throw new Error(`Couldn’t check existing inquiry thread: ${lookupError.message}`);
    }

    if (existingThreads && existingThreads.length > 0) {
      const threadIds = existingThreads.map((t) => t.id);

      const { data: buyerParticipation, error: partError } = await supabase
        .from('message_thread_participants')
        .select('thread_id')
        .eq('member_id', buyerId)
        .in('thread_id', threadIds)
        .maybeSingle();

      if (partError) {
        throw new Error(`Couldn’t check buyer participation: ${partError.message}`);
      }

      if (buyerParticipation) {
        const { data: existingThread, error: threadError } = await supabase
          .from('message_threads')
          .select('*')
          .eq('id', buyerParticipation.thread_id)
          .single();

        if (threadError) {
          throw new Error(`Couldn’t get existing inquiry thread: ${threadError.message}`);
        }

        const results = await buildThreadsWithParticipants(
          supabase,
          [existingThread as MessageThread],
          params.createdBy,
        );
        return { thread: results[0], existing: true };
      }
    }
  }

  // Direct thread duplicate check — an existing direct thread between the same two identities
  // (a member, or a shop), whichever of them started it.
  if (params.type === 'direct' && params.participantIds.length === 2) {
    const identities = params.participantIds.map((memberId, index) => ({
      type: params.contextTypes?.[index] ?? 'member',
      id: params.contextIds?.[index] ?? memberId,
    }));

    const { data: mine, error: lookupError } = await supabase
      .from('message_thread_participants')
      .select('thread_id, context_type, context_id, message_threads!inner(type)')
      .eq('member_id', params.createdBy)
      .eq('message_threads.type', 'direct');

    if (lookupError) {
      throw new Error(`Couldn’t check existing direct thread: ${lookupError.message}`);
    }

    const threadIds = (mine ?? []).map((p) => p.thread_id);
    if (threadIds.length > 0) {
      const { data: rows, error: rowsError } = await supabase
        .from('message_thread_participants')
        .select('thread_id, context_type, context_id')
        .in('thread_id', threadIds);

      if (rowsError) {
        throw new Error(`Couldn’t check existing direct thread: ${rowsError.message}`);
      }

      const byThread = new Map<string, string[]>();
      for (const r of rows ?? []) {
        const list = byThread.get(r.thread_id) ?? [];
        list.push(`${r.context_type}:${r.context_id}`);
        byThread.set(r.thread_id, list);
      }
      const wanted = identities.map((i) => `${i.type}:${i.id}`).sort();
      const match = [...byThread.entries()].find(
        ([, keys]) => keys.length === 2 && [...keys].sort().join() === wanted.join(),
      );

      if (match) {
        const { data: existingThread, error: threadError } = await supabase
          .from('message_threads')
          .select('*')
          .eq('id', match[0])
          .single();

        if (threadError) {
          throw new Error(`Couldn’t get existing direct thread: ${threadError.message}`);
        }

        const results = await buildThreadsWithParticipants(
          supabase,
          [existingThread as MessageThread],
          params.createdBy,
        );
        return { thread: results[0], existing: true };
      }
    }
  }

  // The caller (an API route) has authorized this thread; the service role writes it.
  const admin = createAdminClient();

  const { data: thread, error: threadError } = await admin
    .from('message_threads')
    .insert({
      type: params.type,
      created_by: params.createdBy,
      listing_id: params.listingId ?? null,
      shop_id: params.shopId ?? null,
    })
    .select()
    .single();

  if (threadError) {
    throw new Error(`Couldn’t create thread: ${threadError.message}`);
  }

  const participantRows = params.participantIds.map((memberId, index) => ({
    thread_id: thread.id,
    member_id: memberId,
    role: params.roles[index],
    context_type: params.contextTypes?.[index] ?? ('member' as const),
    context_id: params.contextIds?.[index] ?? memberId,
  }));

  const { error: participantsError } = await admin
    .from('message_thread_participants')
    .insert(participantRows);

  if (participantsError) {
    await admin.from('message_threads').delete().eq('id', thread.id);
    throw new Error(`Couldn’t create thread participants: ${participantsError.message}`);
  }

  // [B1] Return ThreadWithParticipants instead of raw MessageThread
  const results = await buildThreadsWithParticipants(
    supabase,
    [thread as MessageThread],
    params.createdBy,
  );
  return { thread: results[0], existing: false };
}

export async function getMessagesServer(
  userId: string,
  threadId: string,
  cursor?: string,
  limit = 50,
): Promise<{ messages: MessageWithSender[]; nextCursor: string | null }> {
  const supabase = await createClient();

  if (!(await canAccessThread(supabase, threadId))) {
    throw new Error('Not a participant in this thread');
  }

  let query = supabase
    .from('messages')
    .select('*')
    .eq('thread_id', threadId)
    .order('created_at', { ascending: false })
    .limit(limit + 1);

  if (cursor) {
    const { data: cursorMessage, error: cursorError } = await supabase
      .from('messages')
      .select('created_at')
      .eq('id', cursor)
      .single();

    if (cursorError) {
      throw new Error(`Couldn’t resolve cursor: ${cursorError.message}`);
    }

    query = query.lt('created_at', cursorMessage.created_at);
  }

  const { data: rawMessages, error: messagesError } = await query;

  if (messagesError) {
    throw new Error(`Couldn’t get messages: ${messagesError.message}`);
  }

  const messages = rawMessages ?? [];
  const hasMore = messages.length > limit;
  const pageMessages = hasMore ? messages.slice(0, limit) : messages;
  const nextCursor = hasMore ? (pageMessages[pageMessages.length - 1]?.id ?? null) : null;

  if (pageMessages.length === 0) {
    return { messages: [], nextCursor: null };
  }

  const senderIds = [...new Set(pageMessages.map((m) => m.sender_id))];

  const { data: senders, error: sendersError } = await supabase
    .from('members')
    .select('id, first_name, last_name, avatar_url')
    .in('id', senderIds);

  if (sendersError) {
    throw new Error(`Couldn’t get message senders: ${sendersError.message}`);
  }

  const senderMap = new Map((senders ?? []).map((s) => [s.id, s]));

  const messagesWithSender: MessageWithSender[] = pageMessages.map((message) => {
    const sender = senderMap.get(message.sender_id);
    return {
      ...message,
      // What the safety filter took out is an audit trail, never shown to the other side.
      original_content: message.sender_id === userId ? message.original_content : null,
      sender: {
        id: sender?.id ?? message.sender_id,
        first_name: sender?.first_name ?? '',
        last_name: sender?.last_name ?? '',
        avatar_url: sender?.avatar_url ?? null,
      },
    } as MessageWithSender;
  });

  // Photos are private: each reader gets short-lived signed URLs for the messages RLS let them read.
  return { messages: await signMessageImages(messagesWithSender), nextCursor };
}

export async function createMessageServer(params: {
  threadId: string;
  senderId: string;
  content: string;
  type?: MessageType;
  metadata?: Record<string, unknown>;
  isFiltered?: boolean;
  originalContent?: string;
  /**
   * Skip the signed-in access check. Only for server jobs with no session (the offer-expiry
   * cron), which have already chosen the thread themselves.
   */
  trusted?: boolean;
}): Promise<MessageWithSender> {
  if (!params.trusted) {
    const supabase = await createClient();
    if (!(await canAccessThread(supabase, params.threadId))) {
      throw new Error('Not a participant in this thread');
    }
  }

  const admin = createAdminClient();

  const { data: message, error } = await admin
    .from('messages')
    .insert({
      thread_id: params.threadId,
      sender_id: params.senderId,
      content: params.content,
      type: params.type ?? 'text',
      metadata: (params.metadata ?? null) as Json | null,
      is_filtered: params.isFiltered ?? false,
      original_content: params.originalContent ?? null,
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Couldn’t create message: ${error.message}`);
  }

  // The insert trigger stamps last_message_at; the preview is written here so it can be ellipsized.
  // Unread counts are incremented by trg_increment_unread_count.
  const preview =
    params.content.length > 100 ? params.content.slice(0, 100) + '...' : params.content;

  const { error: threadUpdateError } = await admin
    .from('message_threads')
    .update({ last_message_at: message.created_at, last_message_preview: preview })
    .eq('id', params.threadId);

  if (threadUpdateError) {
    throw new Error(`Couldn’t update thread metadata: ${threadUpdateError.message}`);
  }

  const { data: sender, error: senderError } = await admin
    .from('members')
    .select('id, first_name, last_name, avatar_url')
    .eq('id', params.senderId)
    .single();

  if (senderError) {
    throw new Error(`Couldn’t get message sender: ${senderError.message}`);
  }

  const [withUrls] = await signMessageImages([
    {
      ...message,
      sender: {
        id: sender.id,
        first_name: sender.first_name,
        last_name: sender.last_name,
        avatar_url: sender.avatar_url,
      },
    } as MessageWithSender,
  ]);
  return withUrls;
}

export async function markThreadReadServer(
  userId: string,
  threadId: string,
  context?: { type: 'member' } | { type: 'shop'; shopId: string },
): Promise<void> {
  const supabase = await createClient();

  // [W1] Verify the user is a participant before marking read
  let verifyQuery = supabase
    .from('message_thread_participants')
    .select('id')
    .eq('thread_id', threadId);

  if (context?.type === 'shop') {
    verifyQuery = verifyQuery.eq('context_type', 'shop').eq('context_id', context.shopId);
  } else {
    verifyQuery = verifyQuery.eq('context_type', 'member').eq('member_id', userId);
  }

  const { data: myParticipant, error: participantError } = await verifyQuery.maybeSingle();

  if (participantError) {
    throw new Error(`Couldn’t verify thread participant: ${participantError.message}`);
  }

  if (!myParticipant) {
    throw new Error('Not a participant in this thread');
  }

  let updateQuery = createAdminClient()
    .from('message_thread_participants')
    .update({ last_read_at: new Date().toISOString(), unread_count: 0 })
    .eq('thread_id', threadId);

  if (context?.type === 'shop') {
    updateQuery = updateQuery.eq('context_type', 'shop').eq('context_id', context.shopId);
  } else {
    updateQuery = updateQuery.eq('member_id', userId);
  }

  const { error } = await updateQuery;

  if (error) {
    throw new Error(`Couldn’t mark thread as read: ${error.message}`);
  }
}

export async function archiveThreadServer(userId: string, threadId: string): Promise<void> {
  const supabase = await createClient();

  if (!(await canAccessThread(supabase, threadId))) {
    throw new Error('Not a participant in this thread');
  }

  const { error } = await createAdminClient()
    .from('message_threads')
    .update({ status: 'archived' })
    .eq('id', threadId);

  if (error) {
    throw new Error(`Couldn’t archive thread: ${error.message}`);
  }
}

export async function getUnreadCountServer(
  userId: string,
  context?: { type: 'member' } | { type: 'shop'; shopId: string },
): Promise<number> {
  const supabase = await createClient();

  let participantQuery = supabase
    .from('message_thread_participants')
    .select('thread_id, unread_count');

  if (context?.type === 'shop') {
    participantQuery = participantQuery.eq('context_type', 'shop').eq('context_id', context.shopId);
  } else {
    participantQuery = participantQuery.eq('context_type', 'member').eq('member_id', userId);
  }

  const { data: myParticipantRows, error: participantError } = await participantQuery;

  if (participantError) {
    throw new Error(`Couldn’t get unread count: ${participantError.message}`);
  }

  if (!myParticipantRows || myParticipantRows.length === 0) return 0;

  const threadIds = myParticipantRows.map((p) => p.thread_id);

  const { data: activeThreads, error: threadsError } = await supabase
    .from('message_threads')
    .select('id')
    .in('id', threadIds)
    .eq('status', 'active');

  if (threadsError) {
    throw new Error(`Couldn’t get active threads for unread count: ${threadsError.message}`);
  }

  const activeThreadIds = new Set((activeThreads ?? []).map((t) => t.id));

  return myParticipantRows
    .filter((p) => activeThreadIds.has(p.thread_id))
    .reduce((sum, p) => sum + p.unread_count, 0);
}
