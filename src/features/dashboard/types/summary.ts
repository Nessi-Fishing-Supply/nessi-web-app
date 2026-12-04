import type { Notification } from '@/features/notifications/types/notification';
import type { HubStats } from '@/features/dashboard/utils/derive-hub-stats';
import type { HubSectionOrder } from '@/features/dashboard/utils/hub-section-order';

/** A sale as `get_dashboard_summary` returns it: the lifecycle and money fields only. */
export interface SummarySellerOrderRow {
  id: string;
  listing_id: string;
  status: string;
  escrow_status: string;
  fulfillment_method: string | null;
  amount_cents: number;
  nessi_fee_cents: number;
  shipping_cost_cents: number;
  created_at: string;
  shipped_at: string | null;
  delivered_at: string | null;
  verification_deadline: string | null;
  released_at: string | null;
  release_claimed_at: string | null;
  buyer_accepted_at: string | null;
}

/** A purchase still in motion, with what `describeBuyerOrder` needs to say its next step. */
export interface SummaryBuyerOrderRow {
  id: string;
  status: string;
  escrow_status: string;
  fulfillment_method: string | null;
  created_at: string;
  shipped_at: string | null;
  delivered_at: string | null;
  verification_deadline: string | null;
  released_at: string | null;
  buyer_accepted_at: string | null;
  carrier: string | null;
  seller: { first_name: string; last_name: string; slug: string | null } | null;
  listing: {
    title: string;
    location_city: string | null;
    location_state: string | null;
    shop: { shop_name: string; slug: string } | null;
  } | null;
}

export interface SummaryOfferRow {
  buyer_id: string;
  seller_id: string;
  offered_by: string;
  status: 'pending' | 'accepted';
  expires_at: string;
  created_at: string;
  consumed_at: string | null;
}

/**
 * What `public.get_dashboard_summary(p_shop_id)` returns (migration 20261203001400). A `null`
 * block is one the caller may not see in this context (a shop permission they lack, or a
 * member-only block in shop context), never "none".
 */
export interface DashboardSummaryRows {
  context: 'member' | 'shop';
  is_seller: boolean;
  payouts_ready: boolean;
  listings: { active: number; draft: number; views: number; watchers: number } | null;
  seller_orders: SummarySellerOrderRow[] | null;
  buyer_orders: SummaryBuyerOrderRow[] | null;
  offers: SummaryOfferRow[] | null;
  saved: number | null;
  following: number | null;
  unread_messages: number | null;
  unread_notifications: number;
  pending_invites: number | null;
  activity: Notification[];
}

/**
 * Everything the account hub's first paint needs, for one context, from one response. The hub
 * reads its tiles, badges, section order and activity from here; the key is
 * `['dashboard', 'summary', contextKey]` (`'member'` or `'shop:<id>'`).
 */
export interface DashboardSummary {
  context: 'member' | 'shop';
  stats: HubStats;
  sectionOrder: HubSectionOrder;
  /** The caller can see this context's listings / sales (always true for a member). */
  canSeeListings: boolean;
  canSeeSales: boolean;
  counts: {
    saved: number | null;
    following: number | null;
    unreadMessages: number | null;
    unreadNotifications: number;
    pendingInvites: number | null;
  };
  /** The latest activity for this context, newest first, at most `HUB_ACTIVITY_LIMIT`. */
  activity: Notification[];
}
