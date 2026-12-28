import type { OrderWithListing } from '@/features/orders/types/order';
import { deriveHubStats } from '@/features/dashboard/utils/derive-hub-stats';
import { hubSectionOrder } from '@/features/dashboard/utils/hub-section-order';
import { HUB_ACTIVITY_LIMIT } from '@/features/dashboard/constants';
import type { DashboardSummary, DashboardSummaryRows } from '@/features/dashboard/types/summary';

/**
 * The hub's summary from `get_dashboard_summary`'s rows, through the same reducers the hub used
 * when it composed itself from sixteen queries (`deriveHubStats`, `hubSectionOrder`), so a tile
 * can never disagree with the page it links to. Listing counts come from the database's own
 * aggregate rather than from listing rows the hub no longer downloads.
 */
export function buildDashboardSummary(
  rows: DashboardSummaryRows,
  { userId, now = new Date() }: { userId: string; now?: Date },
): DashboardSummary {
  const sellerOrders = rows.seller_orders ?? [];
  const buyerOrders = rows.buyer_orders ?? [];
  // The reducers read only the lifecycle, money and title fields these rows carry.
  const derived = deriveHubStats({
    sellerOrders: sellerOrders as unknown as OrderWithListing[],
    buyerOrders: buyerOrders as unknown as OrderWithListing[],
    payoutsReady: rows.payouts_ready,
    now,
  });
  const listings = rows.listings ?? { active: 0, draft: 0, views: 0, watchers: 0 };

  const sectionOrder =
    rows.context === 'member'
      ? hubSectionOrder({
          userId,
          isSeller: rows.is_seller,
          sellerOrders,
          buyerOrders,
          offers: rows.offers ?? [],
          now,
        })
      : { first: 'selling' as const, selling: 0, buying: 0 };

  return {
    context: rows.context,
    stats: {
      ...derived,
      activeListings: Number(listings.active),
      draftListings: Number(listings.draft),
      totalViews: Number(listings.views),
      totalWatchers: Number(listings.watchers),
    },
    sectionOrder,
    canSeeListings: rows.listings !== null,
    canSeeSales: rows.seller_orders !== null,
    counts: {
      saved: rows.saved,
      following: rows.following,
      unreadMessages: rows.unread_messages,
      unreadNotifications: rows.unread_notifications,
      pendingInvites: rows.pending_invites,
    },
    activity: rows.activity.slice(0, HUB_ACTIVITY_LIMIT),
  };
}
