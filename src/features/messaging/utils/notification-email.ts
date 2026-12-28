import type { SupabaseClient } from '@supabase/supabase-js';
import type { EmailCategory } from '@/features/notifications/utils/email-preferences';

/**
 * Email a member about messaging or offer activity, unless they switched that email off
 * (`community_messages` by default). Never throws.
 */
export async function sendNotificationEmail({
  recipientId,
  subject,
  html,
  category = 'community_messages',
}: {
  recipientId: string;
  subject: string;
  html: string;
  category?: EmailCategory;
}): Promise<void> {
  const { sendMemberEmail } = await import('@/features/notifications/services/member-email-server');
  await sendMemberEmail({ memberId: recipientId, category, subject, html });
}

export async function getOfferEmailContext({
  senderId,
  listingId,
  supabase,
}: {
  senderId: string;
  listingId: string;
  supabase: SupabaseClient;
}): Promise<{ senderName: string; listingTitle: string }> {
  try {
    const [memberResult, listingResult] = await Promise.all([
      supabase.from('members').select('first_name, last_name').eq('id', senderId).single(),
      supabase.from('listings').select('title').eq('id', listingId).single(),
    ]);

    const firstName = memberResult.data?.first_name ?? '';
    const lastName = memberResult.data?.last_name ?? '';
    const senderName = firstName || lastName ? `${firstName} ${lastName}`.trim() : 'A user';
    const listingTitle = listingResult.data?.title ?? 'a listing';

    return { senderName, listingTitle };
  } catch (err) {
    console.error('[getOfferEmailContext] failed:', err);
    return { senderName: 'A user', listingTitle: 'a listing' };
  }
}
