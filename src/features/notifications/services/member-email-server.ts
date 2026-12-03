import { createAdminClient } from '@/libs/supabase/admin';
import { emailAllowed, type EmailCategory } from '@/features/notifications/utils/email-preferences';

/**
 * Send an email to a member unless they switched that kind of email off. Server-only. Never throws:
 * an email must not fail the request that triggered it.
 *
 * `to` overrides the auth email (an order's `buyer_email` snapshot, for instance); the member's
 * preferences are still the ones checked.
 */
export async function sendMemberEmail(params: {
  memberId: string;
  category: EmailCategory;
  subject: string;
  html: string;
  to?: string | null;
}): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const { data: member } = await admin
      .from('members')
      .select('notification_preferences')
      .eq('id', params.memberId)
      .maybeSingle();
    if (!emailAllowed(member?.notification_preferences ?? null, params.category)) return false;

    let to = params.to ?? null;
    if (!to) {
      const { data } = await admin.auth.admin.getUserById(params.memberId);
      to = data?.user?.email ?? null;
    }
    if (!to) return false;

    const { sendEmail } = await import('@/features/email/services/send-email');
    const result = await sendEmail({ to, subject: params.subject, html: params.html });
    // Resend refuses a message by answering `{ error }`, not by throwing.
    if ((result as { error?: unknown } | undefined)?.error) {
      console.error('[sendMemberEmail] refused:', (result as { error: unknown }).error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[sendMemberEmail] failed:', err);
    return false;
  }
}
