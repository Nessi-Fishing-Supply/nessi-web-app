import { createAdminClient } from '@/libs/supabase/admin';
import { getPaymentGateway } from '@/libs/stripe/payments';
import type { Json } from '@/types/database';
import { getCartServer } from '@/features/cart/services/cart-server';
import { getAgreedOffers } from '@/features/checkout/services/agreed-offers-server';
import { fulfillCheckoutPayment } from '@/features/orders/services/create-orders-from-payment';
import { createOrderFulfillmentStore } from '@/features/orders/services/order-fulfillment-store';
import {
  cleanupExpiredReservationsServer,
  extendReservationsForListingsServer,
  releaseReservationsForListingsServer,
  reserveListingsServer,
} from '@/features/reservations/services/reservation-server';
import { formatMemberName } from '@/features/members/utils/format-name';
import { blockedListingIdsForBuyer } from '@/features/blocks/services/trade-access-server';
import type {
  CheckoutDeps,
  CheckoutRecord,
  CheckoutRepository,
} from '@/features/checkout/services/checkout-server';
import type {
  CheckoutCandidate,
  CheckoutFulfillment,
  CheckoutLine,
  CheckoutListingRow,
  CheckoutSeller,
  CheckoutStatus,
  RefundedLine,
  ShippingAddressSnapshot,
} from '@/features/checkout/types/checkout';
import type { SellerIdentity } from '@/features/listings/types/listing';

/**
 * The real dependencies for `checkout-server.ts`. Server-only: used by `src/app/api/checkout/**`.
 *
 * Reads and writes run with the service role, but every query is scoped to the buyer id the route
 * took from the authenticated session — never from the request body.
 */

const LISTING_COLUMNS =
  'id, title, cover_photo_url, cover_focal_x, cover_focal_y, price_cents, quantity, status, seller_id, shop_id, shipping_paid_by, shipping_price_cents, local_pickup, location_city, location_state, deleted_at';

export type CheckoutRow = {
  id: string;
  buyer_id: string;
  buyer_email: string;
  status: string;
  address_id: string | null;
  shipping_address: Json | null;
  fulfillment_method: string;
  lines: Json;
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  payment_intent_id: string | null;
  expires_at: string;
  created_at: string;
  refunded_lines: Json;
};

/** A `checkouts` row as the checkout service's record (also used by the page's prefetch). */
export function checkoutRecordFromRow(row: CheckoutRow): CheckoutRecord {
  return {
    id: row.id,
    buyerId: row.buyer_id,
    buyerEmail: row.buyer_email,
    status: row.status as CheckoutStatus,
    addressId: row.address_id,
    shippingAddress: (row.shipping_address ?? null) as unknown as ShippingAddressSnapshot | null,
    fulfillmentMethod: row.fulfillment_method as CheckoutFulfillment,
    lines: row.lines as unknown as CheckoutLine[],
    subtotalCents: row.subtotal_cents,
    shippingCents: row.shipping_cents,
    totalCents: row.total_cents,
    paymentIntentId: row.payment_intent_id,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    refundedLines: (row.refunded_lines ?? []) as unknown as RefundedLine[],
  };
}

function sellerSnapshot(
  seller: SellerIdentity | null,
  listing: CheckoutListingRow | null,
): CheckoutSeller | null {
  if (!listing) return null;
  const key = listing.shop_id ? `shop:${listing.shop_id}` : `member:${listing.seller_id}`;
  if (!seller) return { key, name: 'Seller', href: null, avatarUrl: null };
  if (seller.type === 'shop') {
    return {
      key,
      name: seller.shop_name,
      href: `/shop/${seller.slug}`,
      avatarUrl: seller.avatar_url,
    };
  }
  return {
    key,
    name: formatMemberName(seller.first_name, seller.last_name),
    href: `/member/${seller.slug}`,
    avatarUrl: seller.avatar_url,
  };
}

export function createCheckoutRepository(
  admin: ReturnType<typeof createAdminClient> = createAdminClient(),
): CheckoutRepository {
  return {
    async getAddress(buyerId, addressId) {
      const { data } = await admin
        .from('addresses')
        .select('id, recipient_name, phone, line1, line2, city, state, zip')
        .eq('id', addressId)
        .eq('user_id', buyerId)
        .maybeSingle();
      return data ?? null;
    },

    async getBuyerName(buyerId) {
      const { data } = await admin
        .from('members')
        .select('first_name, last_name')
        .eq('id', buyerId)
        .maybeSingle();
      return data ? formatMemberName(data.first_name ?? '', data.last_name ?? '').trim() : '';
    },

    async loadCandidates(buyerId) {
      // The cart as the buyer sees it (their session, their RLS), for seller identities…
      const cart = await getCartServer(buyerId);
      if (cart.length === 0) return [];

      // …and the listing rows read fresh, because these are what the price comes from.
      const ids = [...new Set(cart.map((item) => item.listing_id))];
      const { data: listings, error } = await admin
        .from('listings')
        .select(LISTING_COLUMNS)
        .in('id', ids);
      if (error) throw new Error(`Couldn’t read listings: ${error.message}`);
      const byId = new Map((listings ?? []).map((l) => [l.id, l as CheckoutListingRow]));

      // An offer the seller and buyer agreed on, inside its checkout window and not yet used by
      // an order, prices one unit. A consumed or expired offer is not honored.
      const agreedByListing = await getAgreedOffers(admin, buyerId, ids);
      const blocked = await blockedListingIdsForBuyer(buyerId, [...byId.values()], admin);

      return cart.map<CheckoutCandidate>((item) => {
        const listing = byId.get(item.listing_id) ?? null;
        // `quantity` arrives with the cart's quantity column; until then every line is one unit.
        const quantity = (item as { quantity?: number }).quantity ?? 1;
        return {
          cartItemId: item.id,
          quantity,
          priceAtAddCents: Number(item.price_at_add),
          listing,
          seller: sellerSnapshot(item.seller, listing),
          fulfillmentChoice: item.fulfillment_method ?? null,
          agreedPriceCents: agreedByListing.get(item.listing_id)?.amountCents ?? null,
          agreedOfferId: agreedByListing.get(item.listing_id)?.offerId ?? null,
          tradeBlocked: blocked.has(item.listing_id),
        };
      });
    },

    async insertCheckout(row) {
      const { data, error } = await admin
        .from('checkouts')
        .insert({
          buyer_id: row.buyerId,
          buyer_email: row.buyerEmail,
          status: row.status,
          address_id: row.addressId,
          shipping_address: row.shippingAddress as unknown as Json,
          fulfillment_method: row.fulfillmentMethod,
          lines: row.lines as unknown as Json,
          subtotal_cents: row.subtotalCents,
          shipping_cents: row.shippingCents,
          total_cents: row.totalCents,
          expires_at: row.expiresAt,
        })
        .select('*')
        .single();
      if (error || !data) throw new Error(`Couldn’t save checkout: ${error?.message}`);
      return checkoutRecordFromRow(data);
    },

    async getCheckout(buyerId, id) {
      const { data } = await admin
        .from('checkouts')
        .select('*')
        .eq('id', id)
        .eq('buyer_id', buyerId)
        .maybeSingle();
      return data ? checkoutRecordFromRow(data) : null;
    },

    async listOpenCheckouts(buyerId) {
      const { data, error } = await admin
        .from('checkouts')
        .select('*')
        .eq('buyer_id', buyerId)
        .eq('status', 'open')
        .order('created_at', { ascending: true });
      if (error) throw new Error(`Couldn’t read checkouts: ${error.message}`);
      return (data ?? []).map(checkoutRecordFromRow);
    },

    async updateCheckout(id, patch) {
      const { error } = await admin
        .from('checkouts')
        .update({
          ...(patch.status ? { status: patch.status } : {}),
          ...(patch.paymentIntentId !== undefined
            ? { payment_intent_id: patch.paymentIntentId }
            : {}),
          ...(patch.expiresAt ? { expires_at: patch.expiresAt } : {}),
        })
        .eq('id', id);
      if (error) throw new Error(`Couldn’t update checkout: ${error.message}`);
    },

    async getListingRows(ids) {
      if (ids.length === 0) return [];
      const { data, error } = await admin.from('listings').select(LISTING_COLUMNS).in('id', ids);
      if (error) throw new Error(`Couldn’t read listings: ${error.message}`);
      return (data ?? []) as CheckoutListingRow[];
    },

    blockedListingIds(buyerId, rows) {
      return blockedListingIdsForBuyer(buyerId, rows, admin);
    },

    async getOrdersForCheckout(id) {
      const { data } = await admin
        .from('orders')
        .select('id, listing_id, listing:listings(title)')
        .eq('checkout_id', id)
        .order('created_at', { ascending: true });
      return (data ?? []).map((row) => {
        const listing = Array.isArray(row.listing) ? row.listing[0] : row.listing;
        return { id: row.id, listingId: row.listing_id, title: listing?.title ?? 'Your item' };
      });
    },
  };
}

export function createCheckoutDeps(): CheckoutDeps {
  const gateway = getPaymentGateway();
  return {
    repo: createCheckoutRepository(),
    holds: {
      reserve: reserveListingsServer,
      release: releaseReservationsForListingsServer,
      extend: extendReservationsForListingsServer,
      sweepExpired: cleanupExpiredReservationsServer,
    },
    gateway,
    // The webhook's own work, run inline for a paid checkout whose orders never arrived.
    async fulfillPayment(record, intent) {
      const result = await fulfillCheckoutPayment({
        paymentIntent: {
          id: intent.id,
          amount: intent.amountCents,
          metadata: { checkout_id: record.id },
        },
        store: createOrderFulfillmentStore(),
        gateway,
      });
      record.status = result.refundedInFull ? 'refunded' : 'completed';
    },
  };
}
