import { formatPriceExact } from '@/features/shared/utils/format';
import { OFFER_CHECKOUT_WINDOW_HOURS } from '@/features/messaging/utils/offer-validation';

/**
 * What accepting an offer commits the person accepting to, asked before the tap goes through. The window is
 * the constant that sets the accepted offer's `expires_at` (offers-server), so the dialog, the
 * thread line and the countdown always agree.
 *
 * It promises only what accepting does: the price is held for the buyer's checkout. Nothing
 * reserves the listing itself (acceptOfferServer sets no hold), so the dialog does not say so.
 */
export function acceptOfferConfirmation({
  amountCents,
  itemTitle,
  buyerName,
  confirmerRole = 'seller',
}: {
  amountCents: number;
  itemTitle: string | null | undefined;
  buyerName: string | null | undefined;
  /**
   * Who is accepting: a seller accepts a buyer's offer, a buyer accepts a seller's counter-offer.
   * The buyer is spoken to ("You'll have…"), never named to themselves in the third person.
   */
  confirmerRole?: 'buyer' | 'seller';
}): { title: string; message: string } {
  const item = itemTitle?.trim() || 'this item';
  const title = `Accept ${formatPriceExact(amountCents)} for ${item}?`;
  if (confirmerRole === 'buyer') {
    return {
      title,
      message: `You'll have ${OFFER_CHECKOUT_WINDOW_HOURS} hours to check out at this price. The item stays for sale until someone checks out, so another buyer can still get it first.`,
    };
  }
  const buyer = buyerName?.trim() || 'The buyer';
  return {
    title,
    message: `${buyer} gets ${OFFER_CHECKOUT_WINDOW_HOURS} hours to check out at this price. The item stays for sale until someone checks out, so another buyer can still get it first.`,
  };
}
