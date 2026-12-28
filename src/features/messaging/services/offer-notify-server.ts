import { createAdminClient } from '@/libs/supabase/admin';
import { formatPriceExact } from '@/features/shared/utils/format';
import { offerAddressee } from '@/features/messaging/utils/offer-state';
import { OFFER_CHECKOUT_WINDOW_HOURS } from '@/features/messaging/utils/offer-validation';
import { sendNotificationEmail } from '@/features/messaging/utils/notification-email';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { notificationLinks } from '@/features/notifications/utils/notification-links';
import { resolveNotificationsServer } from '@/features/notifications/services/resolve-notifications';
import type { NotificationType } from '@/features/notifications/types/notification';
import type { Offer } from '@/features/messaging/types/offer';

export type OfferEvent =
  | 'received'
  | 'countered'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'checkout_lapsed';

/** A shop listing is negotiated as the shop: its name stands in for the seller's own. */
async function partyName(memberId: string, offer: Offer): Promise<string> {
  const admin = createAdminClient();
  if (memberId === offer.seller_id) {
    const { data: listing } = await admin
      .from('listings')
      .select('shop_id, shops(shop_name)')
      .eq('id', offer.listing_id)
      .maybeSingle();
    const shop = listing?.shops as { shop_name: string } | null | undefined;
    if (shop?.shop_name) return shop.shop_name;
  }
  const { data } = await admin
    .from('members')
    .select('first_name, last_name')
    .eq('id', memberId)
    .maybeSingle();
  return data ? `${data.first_name} ${data.last_name}`.trim() : 'Someone';
}

/**
 * The in-app notification and email for one step of a negotiation. Server-only; never throws.
 *
 * - received / countered → the party the offer is now addressed to
 * - accepted / declined → the party who made the offer
 * - expired → the party who made it (it ran out unanswered)
 * - checkout_lapsed → the buyer, whose checkout window closed
 */
export async function notifyOfferEvent(
  event: OfferEvent,
  offer: Offer,
  actorId: string | null,
): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: listing } = await admin
      .from('listings')
      .select('title')
      .eq('id', offer.listing_id)
      .maybeSingle();
    const title = listing?.title ?? 'a listing';
    const amount = formatPriceExact(offer.amount_cents);
    const actorName = actorId ? await partyName(actorId, offer) : 'Nessi';

    const plan: Record<
      OfferEvent,
      { to: string; type: NotificationType; title: string; body: string; email?: string }
    > = {
      received: {
        to: offerAddressee(offer),
        type: 'offer_received',
        title: `${actorName} Offered ${amount}`,
        body: title,
        email: 'received',
      },
      countered: {
        to: offerAddressee(offer),
        type: 'offer_countered',
        title: `${actorName} Countered at ${amount}`,
        body: title,
        email: 'countered',
      },
      accepted: {
        to: offer.offered_by,
        type: 'offer_accepted',
        title: `${actorName} Accepted ${amount}`,
        body:
          offer.offered_by === offer.buyer_id
            ? `${title}. This price is good for ${OFFER_CHECKOUT_WINDOW_HOURS} hours. The item is not held: if someone else buys it first, the offer ends.`
            : `${title}. The buyer has ${OFFER_CHECKOUT_WINDOW_HOURS} hours to check out.`,
        email: 'accepted',
      },
      declined: {
        to: offer.offered_by,
        type: 'offer_declined',
        title: `${actorName} Declined ${amount}`,
        body: title,
        email: 'declined',
      },
      expired: {
        to: offer.offered_by,
        type: 'offer_expired',
        title: `Your Offer of ${amount} Expired`,
        body: `${title}. It was not answered in time.`,
      },
      checkout_lapsed: {
        to: offer.buyer_id,
        type: 'offer_expired',
        title: `The ${amount} Price Ran Out`,
        body: `${title}. The checkout window closed; it is back at its asking price.`,
      },
    };

    const step = plan[event];
    dispatchNotification({
      userId: step.to,
      type: step.type,
      title: step.title,
      body: step.body,
      data: { thread_id: offer.thread_id, offer_id: offer.id, listing_id: offer.listing_id },
      link: notificationLinks.thread(offer.thread_id),
    });

    // The step answers an earlier notification: it stops asking, and says how it ended.
    const OFFERED = ['offer_received', 'offer_countered'] as const;
    const settles: Partial<
      Record<OfferEvent, { offerId: string | null; types: NotificationType[]; body: string }>
    > = {
      accepted: {
        offerId: offer.id,
        types: [...OFFERED],
        body: `${title}. Accepted at ${amount}.`,
      },
      declined: { offerId: offer.id, types: [...OFFERED], body: `${title}. Declined.` },
      countered: {
        offerId: offer.parent_offer_id,
        types: [...OFFERED],
        body: `${title}. Countered at ${amount}.`,
      },
      expired: { offerId: offer.id, types: [...OFFERED], body: `${title}. It expired unanswered.` },
      checkout_lapsed: {
        offerId: offer.id,
        types: ['offer_accepted'],
        body: `${title}. The checkout window closed.`,
      },
    };
    const settled = settles[event];
    if (settled?.offerId) {
      await resolveNotificationsServer(
        { types: settled.types, offerId: settled.offerId },
        { body: settled.body },
      );
    }

    if (step.email) {
      const { offerNotification } = await import('@/features/email/templates/offer-notification');
      const mail = offerNotification({
        type: step.email as 'received' | 'countered' | 'accepted' | 'declined',
        listingTitle: title,
        amount: offer.amount_cents,
        senderName: actorName,
        threadId: offer.thread_id,
      });
      await sendNotificationEmail({ recipientId: step.to, ...mail });
    }
  } catch (err) {
    console.error(`[notifyOfferEvent:${event}] failed:`, err);
  }
}
