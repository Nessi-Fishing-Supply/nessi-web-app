import type { Database } from '@/types/database';
import { formatDate } from '@/features/shared/utils/dates';

// Base types from database
export type Order = Database['public']['Tables']['orders']['Row'];
export type OrderInsert = Database['public']['Tables']['orders']['Insert'];
export type OrderUpdate = Database['public']['Tables']['orders']['Update'];

// Status union types
export type OrderStatus =
  | 'paid'
  | 'shipped'
  | 'delivered'
  | 'verification'
  | 'released'
  | 'disputed'
  | 'refunded';
export type EscrowStatus = 'held' | 'released' | 'disputed' | 'refunded';
export type Carrier = 'USPS' | 'UPS' | 'FedEx' | 'DHL' | 'Other';

/** A buyer's "Report a problem" on an order (`order_disputes`), readable by buyer and seller. */
export type OrderDispute = {
  id: string;
  reason: string;
  description: string;
  status: 'open' | 'resolved';
  created_at: string;
};

// Enriched order type with joined data (for list/detail views)
export type OrderWithListing = Order & {
  /**
   * Buyer reads only: false after a block either way with the seller, when the listing, profile
   * and shop pages are not-found for the buyer. The order shows the item without linking to them.
   */
  listing_reachable?: boolean;
  /** Problem reports, newest last. Absent on rows loaded without the embed. */
  disputes?: OrderDispute[];
  listing: {
    title: string;
    cover_photo_url: string | null;
    /** The cover's focal point (`coverFocus`). Absent on rows loaded without it. */
    cover_focal_x?: number | null;
    cover_focal_y?: number | null;
    /** The listing's published pickup area ("City, ST"), never a street address. */
    location_city?: string | null;
    location_state?: string | null;
    /** Set when a shop sold it: the buyer is shown the shop, not its owner. */
    shop?: { shop_name: string; slug: string } | null;
  };
  buyer: {
    first_name: string;
    last_name: string;
    avatar_url: string | null;
  } | null;
  seller: {
    first_name: string;
    last_name: string;
    avatar_url: string | null;
    slug?: string | null;
    stripe_account_id: string | null;
  };
};

// Timeline step definition (used by OrderTimeline component)
export type TimelineStepDef = {
  key: OrderStatus;
  label: string;
  getDescription: (order: Order) => string | undefined;
};

// Timeline steps constant
export const TIMELINE_STEPS: TimelineStepDef[] = [
  {
    key: 'paid',
    label: 'Payment Confirmed',
    getDescription: (order) =>
      order.created_at ? `Paid on ${formatDate(order.created_at)}` : undefined,
  },
  {
    key: 'shipped',
    label: 'Shipped',
    getDescription: (order) => {
      if (!order.shipped_at) return undefined;
      const parts = [`Shipped on ${formatDate(order.shipped_at)}`];
      if (order.carrier) parts.push(`via ${order.carrier}`);
      return parts.join(' ');
    },
  },
  {
    key: 'delivered',
    label: 'Delivered',
    getDescription: (order) =>
      order.delivered_at ? `Delivered on ${formatDate(order.delivered_at)}` : undefined,
  },
  {
    key: 'verification',
    label: 'Buyer Verification',
    getDescription: (order) => {
      if (order.verification_deadline) {
        const deadline = new Date(order.verification_deadline);
        const now = new Date();
        if (deadline > now) {
          const days = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          return `${days} day${days !== 1 ? 's' : ''} remaining to verify`;
        }
        return 'Verification window closed';
      }
      return '3-day window to confirm item arrived as described';
    },
  },
  {
    key: 'released',
    label: 'Funds Released',
    getDescription: (order) =>
      order.released_at ? `Released on ${formatDate(order.released_at)}` : undefined,
  },
];

// Status → Pill variant mapping for order cards
export const STATUS_PILL_MAP: Record<
  OrderStatus,
  'primary' | 'warning' | 'success' | 'error' | 'default'
> = {
  paid: 'primary',
  shipped: 'warning',
  delivered: 'success',
  verification: 'warning',
  released: 'success',
  disputed: 'error',
  refunded: 'default',
};

// Status display labels
export const STATUS_LABELS: Record<OrderStatus, string> = {
  paid: 'Paid',
  shipped: 'Shipped',
  delivered: 'Delivered',
  verification: 'Verification',
  released: 'Released',
  disputed: 'Under Review',
  refunded: 'Refunded',
};
