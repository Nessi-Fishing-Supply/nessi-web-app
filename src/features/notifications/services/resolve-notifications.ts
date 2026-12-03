import { createAdminClient } from '@/libs/supabase/admin';
import type { NotificationType } from '@/features/notifications/types/notification';

/**
 * Which notifications are about one subject: by type, plus the subject's link (shop invites and
 * ownership transfers are written with `/invite/{token}` and `/shop/transfer/{token}`) or its offer
 * id (`data.offer_id`). `userId` narrows it to one recipient.
 */
export type NotificationSubject = {
  types: NotificationType[];
  userId?: string;
  /** Everyone but this recipient (the other side of an offer, which may be a shop's staff). */
  excludeUserId?: string;
  link?: string;
  offerId?: string;
};

/**
 * Once a notification's subject is settled (an invite accepted or expired, a transfer answered, an
 * offer answered), it is no longer asking for anything: mark it read, and let its wording say how
 * it ended. Server-only, admin client (it may be another member's notification). Never throws: it
 * is a follow-up to an action that has already happened.
 */
export async function resolveNotificationsServer(
  subject: NotificationSubject,
  outcome: { title?: string; body?: string; link?: string },
): Promise<void> {
  if (!subject.link && !subject.offerId) return;
  try {
    const admin = createAdminClient();
    let query = (admin as any)
      .from('notifications')
      .update({
        is_read: true,
        ...(outcome.title !== undefined ? { title: outcome.title } : {}),
        ...(outcome.body !== undefined ? { body: outcome.body } : {}),
        ...(outcome.link !== undefined ? { link: outcome.link } : {}),
      })
      .in('type', subject.types);
    if (subject.userId) query = query.eq('user_id', subject.userId);
    if (subject.excludeUserId) query = query.neq('user_id', subject.excludeUserId);
    if (subject.link) query = query.eq('link', subject.link);
    if (subject.offerId) query = query.contains('data', { offer_id: subject.offerId });
    const { error } = await query;
    if (error) console.error('[resolveNotifications] update failed', error.message);
  } catch (error) {
    console.error('[resolveNotifications] failed', String(error));
  }
}

/**
 * The subject is live again under a new link (a resent invite gets a new token): its notification
 * moves to that link and is unread again, so the recipient has one live notification, not one per
 * send. Returns how many were moved (0 when the recipient had none). Never throws.
 */
export async function repointNotificationsServer(
  subject: NotificationSubject,
  link: string,
): Promise<number> {
  if (!subject.link && !subject.offerId) return 0;
  try {
    const admin = createAdminClient();
    let query = (admin as any)
      .from('notifications')
      .update({ link, is_read: false })
      .in('type', subject.types);
    if (subject.userId) query = query.eq('user_id', subject.userId);
    if (subject.link) query = query.eq('link', subject.link);
    if (subject.offerId) query = query.contains('data', { offer_id: subject.offerId });
    const { data, error } = await query.select('id');
    if (error) {
      console.error('[repointNotifications] update failed', error.message);
      return 0;
    }
    return (data ?? []).length;
  } catch (error) {
    console.error('[repointNotifications] failed', String(error));
    return 0;
  }
}
