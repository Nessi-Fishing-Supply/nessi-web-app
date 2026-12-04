import { createAdminClient } from '@/libs/supabase/admin';
import type { Json } from '@/types/database';
import {
  ListingUnavailableError,
  type FulfillmentCheckout,
  type OrderFulfillmentStore,
} from '@/features/orders/services/create-orders-from-payment';
import { orderSellerRecipients } from '@/features/orders/services/order-recipients-server';
import { blockedListingIdsForBuyer } from '@/features/blocks/services/trade-access-server';
import type { CheckoutLine, ShippingAddressSnapshot } from '@/features/checkout/types/checkout';

/** The database behind `fulfillCheckoutPayment`. Service role: the webhook has no user session. */
export function createOrderFulfillmentStore(
  admin: ReturnType<typeof createAdminClient> = createAdminClient(),
): OrderFulfillmentStore {
  return {
    async getCheckout(id) {
      const { data, error } = await admin
        .from('checkouts')
        .select('id, buyer_id, buyer_email, shipping_address, lines, total_cents, status')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(`Couldn’t load checkout ${id}: ${error.message}`);
      if (!data) return null;
      const checkout: FulfillmentCheckout = {
        id: data.id,
        buyerId: data.buyer_id,
        buyerEmail: data.buyer_email,
        shippingAddress: (data.shipping_address ??
          null) as unknown as ShippingAddressSnapshot | null,
        lines: data.lines as unknown as CheckoutLine[],
        totalCents: data.total_cents,
        status: data.status,
      };
      return checkout;
    },

    async getOrderListingIds(paymentIntentId) {
      const { data, error } = await admin
        .from('orders')
        .select('listing_id')
        .eq('stripe_payment_intent_id', paymentIntentId);
      if (error) throw new Error(`Couldn’t read orders: ${error.message}`);
      return (data ?? []).map((row) => row.listing_id);
    },

    async getListingState(listingId) {
      const [{ data: listing, error }, { data: reservation }] = await Promise.all([
        admin
          .from('listings')
          .select('id, status, quantity, deleted_at')
          .eq('id', listingId)
          .maybeSingle(),
        admin
          .from('reservations')
          .select('reserved_by, reserved_until')
          .eq('listing_id', listingId)
          .maybeSingle(),
      ]);
      if (error) throw new Error(`Couldn’t read listing ${listingId}: ${error.message}`);
      if (!listing) return null;
      return {
        id: listing.id,
        status: listing.status,
        quantity: listing.quantity,
        deletedAt: listing.deleted_at,
        // Who held it, even when the hold lapsed: the buyer's own lapsed hold is still theirs
        // (no refund), and anyone else's lapsed hold holds nothing.
        reservedBy: reservation?.reserved_by ?? null,
        holdExpired: reservation
          ? new Date(reservation.reserved_until).getTime() <= Date.now()
          : false,
      };
    },

    async createOrder(input) {
      const { data, error } = await admin.rpc('create_checkout_order', {
        p_checkout_id: input.checkoutId as string,
        p_listing_id: input.listingId,
        p_buyer_id: input.buyerId,
        p_buyer_email: input.buyerEmail,
        p_seller_id: input.sellerId as string,
        p_stripe_payment_intent_id: input.stripePaymentIntentId,
        p_amount_cents: input.amountCents,
        p_nessi_fee_cents: input.nessiFeeCents,
        p_shipping_cost_cents: input.shippingCostCents,
        p_quantity: input.quantity,
        p_shipping_address: input.shippingAddress as unknown as Json | null,
        p_fulfillment_method: input.fulfillmentMethod,
        p_offer_id: input.offerId ?? undefined,
      });
      if (error) {
        // create_checkout_order() refuses a listing that cannot be sold any more, and an offer
        // price whose offer was used by another order or ran out (the line is refunded).
        if (
          error.message.includes('listing_unavailable') ||
          error.message.includes('offer_unavailable')
        ) {
          throw new ListingUnavailableError(input.listingId);
        }
        throw new Error(`Couldn’t create order for ${input.listingId}: ${error.message}`);
      }
      return (data as string | null) ?? null;
    },

    async isTradeBlocked(buyerId, line) {
      const blocked = await blockedListingIdsForBuyer(
        buyerId,
        [{ id: line.listingId, seller_id: line.sellerId, shop_id: line.shopId ?? null }],
        admin,
      );
      return blocked.has(line.listingId);
    },

    getSellerRecipients(sellerId, shopId) {
      return orderSellerRecipients({ seller_id: sellerId, shop_id: shopId });
    },

    async completeCheckout(id, { paymentIntentId, refundedLines }) {
      const { error } = await admin
        .from('checkouts')
        .update({
          status: 'completed',
          payment_intent_id: paymentIntentId,
          refunded_lines: refundedLines as unknown as Json,
          completed_at: new Date().toISOString(),
        })
        .eq('id', id);
      if (error) throw new Error(`Couldn’t complete checkout ${id}: ${error.message}`);
    },

    async refundCheckout(id, { paymentIntentId, refundedLines }) {
      const { data: refunded, error } = await admin
        .from('checkouts')
        .update({
          status: 'refunded',
          payment_intent_id: paymentIntentId,
          refunded_lines: refundedLines as unknown as Json,
          completed_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('buyer_id, lines')
        .maybeSingle();
      if (error) throw new Error(`Couldn’t close checkout ${id}: ${error.message}`);
      // Nothing was bought: the buyer's holds go back on sale.
      if (refunded) {
        const ids = (refunded.lines as unknown as CheckoutLine[]).map((line) => line.listingId);
        await admin
          .from('reservations')
          .delete()
          .eq('reserved_by', refunded.buyer_id)
          .in('listing_id', ids);
        await admin.rpc('release_expired_reservations');
      }
    },
  };
}
