import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import {
  createThreadServer,
  createMessageServer,
} from '@/features/messaging/services/messaging-server';
import {
  validateOfferAmount,
  OFFER_EXPIRY_HOURS,
  OFFER_CHECKOUT_WINDOW_HOURS,
  acceptedOfferMessage,
} from '@/features/messaging/utils/offer-validation';
import {
  lapsedCheckoutOutcome,
  listingAvailability,
  offerAddressee,
} from '@/features/messaging/utils/offer-state';
import { notifyOfferEvent } from '@/features/messaging/services/offer-notify-server';
import { formatPriceExact } from '@/features/shared/utils/format';
import { hasShopPermission } from '@/libs/shop-permissions';
import { listingParty, mayTradeServer } from '@/features/blocks/services/trade-access-server';
import type {
  Offer,
  OfferStatus,
  OfferWithDetails,
  CreateOfferParams,
  CounterOfferParams,
} from '@/features/messaging/types/offer';

/**
 * Offers. `buyer_id` / `seller_id` always name the listing's buyer and seller; `offered_by` says who
 * made each offer, and it is addressed to the other party — so a counter from the seller is
 * answered by the buyer (audit SB-B3). One offer per thread is live at a time (a unique index on
 * pending offers). Reads run as the signed-in member; every write runs with the service role after
 * the checks in this file, because the offers table has no member write policies.
 *
 * Errors whose message a member should read are `OfferError`s carrying an HTTP status.
 */
export class OfferError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = 'OfferError';
  }
}

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const offerPreview = (amountCents: number) => `Offer: ${formatPriceExact(amountCents)}`;

/** Keep each offer bubble's status snapshot in step with its row. */
async function syncOfferMessage(offerId: string, status: OfferStatus) {
  const admin = createAdminClient();
  const { data: messages } = await admin
    .from('messages')
    .select('id, metadata')
    .eq('type', 'offer_node')
    .eq('metadata->>offer_id', offerId);
  for (const m of messages ?? []) {
    const metadata = { ...((m.metadata as Record<string, unknown> | null) ?? {}), status };
    await admin.from('messages').update({ metadata }).eq('id', m.id);
  }
}

/** Move a pending offer to `status` only if it is still pending; null when someone got there first. */
async function transitionPending(
  offerId: string,
  status: OfferStatus,
  extra: Partial<Pick<Offer, 'expires_at'>> = {},
): Promise<Offer | null> {
  const { data } = await createAdminClient()
    .from('offers')
    .update({ status, ...extra })
    .eq('id', offerId)
    .eq('status', 'pending')
    .select()
    .maybeSingle();
  if (data) await syncOfferMessage(offerId, status);
  return data ?? null;
}

/** The buyer's existing offer thread for this listing, if they have one. */
async function findOfferThread(
  supabase: Awaited<ReturnType<typeof createClient>>,
  buyerId: string,
  listingId: string,
): Promise<string | null> {
  const { data } = await supabase
    .from('message_thread_participants')
    .select('thread_id, message_threads!inner(type, listing_id, status)')
    .eq('member_id', buyerId)
    .eq('role', 'buyer')
    .eq('message_threads.type', 'offer')
    .eq('message_threads.listing_id', listingId)
    .eq('message_threads.status', 'active')
    .limit(1);
  return data?.[0]?.thread_id ?? null;
}

export async function createOfferServer(userId: string, params: CreateOfferParams): Promise<Offer> {
  const supabase = await createClient();

  const { data: listing } = await supabase
    .from('listings')
    .select('id, title, price_cents, status, seller_id, shop_id')
    .eq('id', params.listingId)
    .maybeSingle();

  if (!listing) throw new OfferError('That listing is not available', 404);
  if (listing.status !== 'active') throw new OfferError('This listing is no longer for sale', 400);
  if (userId === listing.seller_id) {
    throw new OfferError('You cannot make an offer on your own listing', 400);
  }
  if (params.sellerId !== listing.seller_id) {
    throw new OfferError('That seller does not match this listing', 400);
  }

  const amountCents = Math.round(Number(params.amountCents));
  const validation = validateOfferAmount(amountCents, listing.price_cents);
  if (!validation.valid) throw new OfferError(validation.error!, 400);

  // A block either way with the seller (for a shop listing, its owner) ends trade.
  const sellerSide = listingParty(listing);
  if (sellerSide && !(await mayTradeServer({ kind: 'member', memberId: userId }, sellerSide))) {
    throw new OfferError('You cannot make an offer to this seller', 403);
  }

  // One conversation per buyer and listing: a new offer continues the existing one.
  let threadId = await findOfferThread(supabase, userId, listing.id);
  if (!threadId) {
    const { thread } = await createThreadServer({
      type: 'offer',
      createdBy: userId,
      participantIds: [userId, listing.seller_id],
      roles: ['buyer', 'seller'],
      listingId: listing.id,
      shopId: listing.shop_id ?? undefined,
      contextTypes: ['member', listing.shop_id ? 'shop' : 'member'],
      contextIds: [userId, listing.shop_id ?? listing.seller_id],
    });
    threadId = thread.id;
  }

  const admin = createAdminClient();

  // A new offer replaces whatever was still open in this thread.
  const { data: superseded } = await admin
    .from('offers')
    .update({ status: 'expired' })
    .eq('thread_id', threadId)
    .eq('status', 'pending')
    .select('id');
  for (const o of superseded ?? []) await syncOfferMessage(o.id, 'expired');

  const expiresAt = hoursFromNow(OFFER_EXPIRY_HOURS);
  const { data: offer, error: offerError } = await admin
    .from('offers')
    .insert({
      amount_cents: amountCents,
      buyer_id: userId,
      seller_id: listing.seller_id,
      offered_by: userId,
      listing_id: listing.id,
      thread_id: threadId,
      expires_at: expiresAt,
    })
    .select()
    .single();

  if (offerError) {
    if (offerError.code === '23505') {
      throw new OfferError('There is already an open offer here. Refresh to see it.', 409);
    }
    throw new Error(`Couldn’t create offer: ${offerError.message}`);
  }

  await createMessageServer({
    threadId,
    senderId: userId,
    content: offerPreview(amountCents),
    type: 'offer_node',
    metadata: {
      offer_id: offer.id,
      amount_cents: amountCents,
      original_price_cents: listing.price_cents,
      status: 'pending',
      expires_at: expiresAt,
    },
  });

  void notifyOfferEvent('received', offer, userId);
  return offer;
}

/** Every offer in a thread the member can read, oldest first. */
export async function getOffersForThreadServer(threadId: string): Promise<Offer[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('offers')
    .select('*')
    .eq('thread_id', threadId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`Couldn’t fetch offers: ${error.message}`);
  return data ?? [];
}

export async function getOfferByIdServer(
  userId: string,
  offerId: string,
): Promise<OfferWithDetails | null> {
  const supabase = await createClient();

  const { data: offer } = await supabase.from('offers').select('*').eq('id', offerId).maybeSingle();

  if (!offer || (offer.buyer_id !== userId && offer.seller_id !== userId)) {
    return null;
  }

  const { data: listing } = await supabase
    .from('listings')
    .select('id, title, price_cents, status')
    .eq('id', offer.listing_id)
    .maybeSingle();

  const { data: members, error: membersError } = await supabase
    .from('members')
    .select('id, first_name, last_name, avatar_url')
    .in('id', [offer.buyer_id, offer.seller_id]);

  if (membersError) {
    throw new Error(`Couldn’t fetch offer participants: ${membersError.message}`);
  }

  const memberMap = new Map((members ?? []).map((m) => [m.id, m]));
  const buyerData = memberMap.get(offer.buyer_id);
  const sellerData = memberMap.get(offer.seller_id);

  return {
    ...offer,
    listing: listing ?? null,
    buyer: {
      id: buyerData?.id ?? offer.buyer_id,
      first_name: buyerData?.first_name ?? '',
      last_name: buyerData?.last_name ?? '',
      avatar_url: buyerData?.avatar_url ?? null,
    },
    seller: {
      id: sellerData?.id ?? offer.seller_id,
      first_name: sellerData?.first_name ?? '',
      last_name: sellerData?.last_name ?? '',
      avatar_url: sellerData?.avatar_url ?? null,
    },
  };
}

/** True when the offer's listing belongs to a shop whose Pricing permission this member holds. */
async function canAnswerForShop(userId: string, offer: Pick<Offer, 'listing_id'>) {
  const { data: listing } = await createAdminClient()
    .from('listings')
    .select('shop_id')
    .eq('id', offer.listing_id)
    .maybeSingle();
  if (!listing?.shop_id) return false;
  return hasShopPermission(userId, listing.shop_id, 'pricing', 'full');
}

/** Load an offer and confirm it is pending, in date, and addressed to this member (or their shop). */
async function loadRespondable(userId: string, offerId: string): Promise<Offer> {
  // Read with the service role: shop staff answering for the shop are not on the offer row, so
  // the offers RLS would hide it from them. Who may answer is decided right below.
  const { data: offer } = await createAdminClient()
    .from('offers')
    .select('*')
    .eq('id', offerId)
    .maybeSingle();

  if (!offer) throw new OfferError('Offer not found', 404);
  const addressee = offerAddressee(offer);
  if (addressee !== userId) {
    // An offer to a shop listing's seller is an offer to the shop: staff whose role grants
    // Pricing may answer it as the shop.
    const forShop = addressee === offer.seller_id && (await canAnswerForShop(userId, offer));
    if (!forShop) {
      if (offer.buyer_id !== userId && offer.seller_id !== userId) {
        throw new OfferError('Offer not found', 404);
      }
      throw new OfferError('Only the person this offer was sent to can answer it', 403);
    }
  }
  // A block made after the offer stops it being answered: between the buyer and the seller, or for
  // a shop listing between the buyer and the shop's owner or the staff member answering now (the
  // one rule for messaging, offers and purchase: `trade-access-server`).
  const { data: offerListing } = await createAdminClient()
    .from('listings')
    .select('shop_id')
    .eq('id', offer.listing_id)
    .maybeSingle();
  const answeringSide = offerListing?.shop_id
    ? { kind: 'shop' as const, shopId: offerListing.shop_id, actingMemberId: userId }
    : offer.seller_id
      ? { kind: 'member' as const, memberId: offer.seller_id }
      : null;
  if (
    answeringSide &&
    !(await mayTradeServer({ kind: 'member', memberId: offer.buyer_id }, answeringSide))
  ) {
    throw new OfferError('You can no longer trade with this member', 403);
  }
  // Its listing sold, was marked sold or was taken down: reactivating the listing does not revive it.
  if (offer.ended_at) {
    throw new OfferError('This offer has ended', 409);
  }
  if (offer.status !== 'pending') {
    throw new OfferError('This offer has already been answered', 409);
  }
  if (new Date(offer.expires_at).getTime() <= Date.now()) {
    await transitionPending(offer.id, 'expired');
    throw new OfferError('This offer has expired', 409);
  }
  return offer;
}

export async function acceptOfferServer(userId: string, offerId: string): Promise<Offer> {
  const offer = await loadRespondable(userId, offerId);

  // The buyer then has the checkout window to pay the agreed price.
  const updated = await transitionPending(offer.id, 'accepted', {
    expires_at: hoursFromNow(OFFER_CHECKOUT_WINDOW_HOURS),
  });
  if (!updated) throw new OfferError('This offer has already been answered', 409);

  await createMessageServer({
    threadId: offer.thread_id,
    senderId: userId,
    content: acceptedOfferMessage(offer.amount_cents),
    type: 'system',
  });

  void notifyOfferEvent('accepted', updated, userId);
  return updated;
}

export async function declineOfferServer(userId: string, offerId: string): Promise<Offer> {
  const offer = await loadRespondable(userId, offerId);

  const updated = await transitionPending(offer.id, 'declined');
  if (!updated) throw new OfferError('This offer has already been answered', 409);

  await createMessageServer({
    threadId: offer.thread_id,
    senderId: userId,
    content: `Offer of ${formatPriceExact(offer.amount_cents)} declined`,
    type: 'system',
  });

  void notifyOfferEvent('declined', updated, userId);
  return updated;
}

export async function counterOfferServer(
  userId: string,
  offerId: string,
  params: CounterOfferParams,
): Promise<Offer> {
  const offer = await loadRespondable(userId, offerId);
  const supabase = await createClient();

  const { data: listing } = await supabase
    .from('listings')
    .select('price_cents, status')
    .eq('id', offer.listing_id)
    .maybeSingle();
  if (!listing || listing.status !== 'active') {
    throw new OfferError('This listing is no longer for sale', 400);
  }

  const amountCents = Math.round(Number(params.amountCents));
  const validation = validateOfferAmount(amountCents, listing.price_cents);
  if (!validation.valid) throw new OfferError(validation.error!, 400);
  if (amountCents === offer.amount_cents) {
    throw new OfferError('A counter-offer needs a different amount. To agree, accept it.', 400);
  }

  const countered = await transitionPending(offer.id, 'countered');
  if (!countered) throw new OfferError('This offer has already been answered', 409);

  const expiresAt = hoursFromNow(OFFER_EXPIRY_HOURS);
  const { data: counterOffer, error: counterError } = await createAdminClient()
    .from('offers')
    .insert({
      amount_cents: amountCents,
      buyer_id: offer.buyer_id,
      seller_id: offer.seller_id,
      offered_by: userId,
      listing_id: offer.listing_id,
      thread_id: offer.thread_id,
      parent_offer_id: offer.id,
      expires_at: expiresAt,
    })
    .select()
    .single();

  if (counterError) {
    throw new Error(`Couldn’t create counter offer: ${counterError.message}`);
  }

  await createMessageServer({
    threadId: offer.thread_id,
    senderId: userId,
    content: offerPreview(amountCents),
    type: 'offer_node',
    metadata: {
      offer_id: counterOffer.id,
      amount_cents: amountCents,
      original_price_cents: listing.price_cents,
      status: 'pending',
      expires_at: expiresAt,
      parent_offer_id: offer.id,
    },
  });

  void notifyOfferEvent('countered', counterOffer, userId);
  return counterOffer;
}

/** The member's offers still in play, as buyer or seller: pending or accepted, in date, unused. */
export async function getLiveOffersForMemberServer(userId: string): Promise<Offer[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('offers')
    .select('*')
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .in('status', ['pending', 'accepted'])
    .gt('expires_at', new Date().toISOString())
    // An accepted offer an order already used is done, not in play.
    .is('consumed_at', null)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(`Couldn’t list live offers: ${error.message}`);
  return data ?? [];
}

export async function getOffersForListingServer(
  userId: string,
  listingId: string,
): Promise<Offer[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('offers')
    .select('*')
    .eq('listing_id', listingId)
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Couldn’t fetch offers for listing: ${error.message}`);
  }

  return data ?? [];
}

/**
 * Cron: pending offers past their 24 hours, and accepted offers whose checkout window closed,
 * become expired. Each gets a line in its thread and a notification.
 */
export async function expirePendingOffersServer(): Promise<{
  expired_pending: number;
  expired_checkout: number;
}> {
  const supabase = createAdminClient();
  const now = new Date().toISOString();

  const { data: pendingExpired, error: pendingError } = await supabase
    .from('offers')
    .update({ status: 'expired' })
    .eq('status', 'pending')
    .lt('expires_at', now)
    .select()
    .limit(100);

  if (pendingError) {
    throw new Error(`Couldn’t expire pending offers: ${pendingError.message}`);
  }

  // An accepted offer an order already used is settled: its window closing changes nothing.
  const { data: acceptedExpired, error: acceptedError } = await supabase
    .from('offers')
    .update({ status: 'expired' })
    .eq('status', 'accepted')
    .is('consumed_at', null)
    .lt('expires_at', now)
    .select()
    .limit(100);

  if (acceptedError) {
    throw new Error(`Couldn’t expire accepted offers: ${acceptedError.message}`);
  }

  // Whether each lapsed offer's listing is still for sale: a sold or delisted one was settled
  // (settleListingOffersServer) when it left the market, and is not "back at its asking price".
  const lapsedListingIds = [...new Set((acceptedExpired ?? []).map((o) => o.listing_id))];
  const { data: lapsedListings } = lapsedListingIds.length
    ? await supabase.from('listings').select('id, status, deleted_at').in('id', lapsedListingIds)
    : { data: [] };
  const availabilityOf = new Map(
    (lapsedListings ?? []).map((l) => [l.id, listingAvailability(l)] as const),
  );

  const jobs: { offer: Offer; line: string; event: 'expired' | 'checkout_lapsed' | null }[] = [
    ...(pendingExpired ?? []).map((offer) => ({
      offer,
      line: 'This offer has expired.',
      event: 'expired' as const,
    })),
    ...(acceptedExpired ?? []).map((offer) => {
      const outcome = lapsedCheckoutOutcome(
        availabilityOf.get(offer.listing_id) ?? 'unavailable',
        offer.ended_reason,
      );
      return {
        offer,
        line: outcome.threadLine,
        event: outcome.notifyLapse ? ('checkout_lapsed' as const) : null,
      };
    }),
  ];

  for (const { offer, line, event } of jobs) {
    try {
      await syncOfferMessage(offer.id, 'expired');
      if (event !== 'expired') {
        // The buyer did check out at the agreed price: nothing lapsed, so nothing to say.
        const { count } = await supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('buyer_id', offer.buyer_id)
          .eq('listing_id', offer.listing_id)
          .gte('created_at', offer.created_at);
        if (count) continue;
      }
      await createMessageServer({
        threadId: offer.thread_id,
        senderId: offer.offered_by,
        content: line,
        type: 'system',
        trusted: true,
      });
      if (event) void notifyOfferEvent(event, offer, null);
    } catch (err) {
      console.error(`Couldn’t record expiry for offer ${offer.id}:`, err);
    }
  }

  return {
    expired_pending: pendingExpired?.length ?? 0,
    expired_checkout: acceptedExpired?.length ?? 0,
  };
}
