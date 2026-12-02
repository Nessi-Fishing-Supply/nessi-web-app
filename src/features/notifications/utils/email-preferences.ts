import type { Json } from '@/types/database';

/**
 * The four email switches in Account settings → Notifications
 * (`members.notification_preferences.email`). Every member-facing email Nessi sends is gated by
 * exactly one of them; a missing or malformed value means "on".
 *
 * - `order_updates`: shipped, picked up / delivered, payment released, problem reports
 * - `listing_activity`: price drops on saved listings
 * - `community_messages`: new messages and offer activity
 * - `marketing`: no email is sent under it yet
 */
export type EmailCategory =
  | 'order_updates'
  | 'listing_activity'
  | 'community_messages'
  | 'marketing';

export function emailAllowed(prefs: Json | null | undefined, category: EmailCategory): boolean {
  if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs)) return true;
  const email = (prefs as Record<string, unknown>)['email'];
  if (!email || typeof email !== 'object' || Array.isArray(email)) return true;
  const value = (email as Record<string, unknown>)[category];
  return typeof value === 'boolean' ? value : true;
}
