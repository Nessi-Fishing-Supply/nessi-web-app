import { createAdminClient } from '@/libs/supabase/admin';
import { getShopMembersWithPermission } from '@/features/messaging/utils/shop-notification';
import { sendNotificationEmail } from '@/features/messaging/utils/notification-email';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { notificationLinks } from '@/features/notifications/utils/notification-links';

/**
 * Tell the other side of a thread about a new message: an in-app `new_message` notification for
 * every other participant (and every staff member of a shop participant who can read its inbox),
 * plus one email per person for the first unread message only, so a burst sends one email.
 * Each person is reached once and the sender never. Server-only; never throws.
 *
 * Reads with the service role: the caller (a message route) has already confirmed the sender is in
 * the thread.
 */
export async function notifyNewMessage(params: {
  threadId: string;
  senderId: string;
  /** The shop the sender wrote as, when they wrote from a shop inbox. */
  senderShopId?: string | null;
  preview: string;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    const [{ data: participants }, { data: sender }] = await Promise.all([
      admin
        .from('message_thread_participants')
        .select('member_id, unread_count, context_type, context_id')
        .eq('thread_id', params.threadId),
      admin.from('members').select('first_name, last_name').eq('id', params.senderId).maybeSingle(),
    ]);

    const senderName = sender ? `${sender.first_name} ${sender.last_name}`.trim() : 'Someone';
    const body =
      params.preview.length > 100 ? params.preview.slice(0, 100) + '...' : params.preview;
    const senderContexts = new Set([params.senderId, params.senderShopId ?? '']);
    const { newMessage } = await import('@/features/email/templates/new-message');

    const notified = new Set<string>([params.senderId]);
    const emailed = new Set<string>([params.senderId]);

    for (const p of participants ?? []) {
      if (senderContexts.has(p.context_id)) continue;

      let shopName: string | undefined;
      let people = [p.member_id];
      if (p.context_type === 'shop') {
        const [{ data: shop }, staff] = await Promise.all([
          admin.from('shops').select('shop_name').eq('id', p.context_id).maybeSingle(),
          getShopMembersWithPermission(p.context_id, 'messaging', 'view'),
        ]);
        shopName = shop?.shop_name ?? undefined;
        // Only staff whose role grants Messaging; the member named on the shop's participant row
        // is told only while they still have it.
        people = staff.map((s) => s.member_id);
      }

      const firstUnread = p.unread_count === 1;
      const mail = firstUnread
        ? newMessage({
            senderName,
            messagePreview: params.preview,
            threadId: params.threadId,
            shopName,
          })
        : null;

      for (const memberId of people) {
        if (!notified.has(memberId)) {
          notified.add(memberId);
          dispatchNotification({
            userId: memberId,
            type: 'new_message',
            title: shopName ? `${senderName} → ${shopName}` : senderName,
            body,
            data: { thread_id: params.threadId },
            link: notificationLinks.thread(params.threadId),
          });
        }
        if (mail && !emailed.has(memberId)) {
          emailed.add(memberId);
          void sendNotificationEmail({ recipientId: memberId, ...mail });
        }
      }
    }
  } catch (err) {
    console.error('[notifyNewMessage] failed:', err);
  }
}
