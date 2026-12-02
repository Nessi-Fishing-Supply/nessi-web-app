import { formatPriceExact } from '@/features/shared/utils/format';

/** The confirmation page's words: what was charged, and what happens next for each order. */

export function confirmationLead(chargedCents: number): string {
  return `You paid ${formatPriceExact(chargedCents)}. Nessi holds the payment until you have the gear and confirm it’s as described.`;
}

export function confirmationNextStep(order: {
  fulfillmentMethod?: string | null;
  sellerName?: string | null;
  pickupLocation?: string | null;
}): string {
  const seller = order.sellerName || 'The seller';
  if (order.fulfillmentMethod === 'pickup') {
    const where = order.pickupLocation ? ` in ${order.pickupLocation}` : '';
    return `Local pickup${where}. Message ${seller} from the order to agree a time.`;
  }
  return `${seller} has been told to ship it. Tracking shows on the order once it does.`;
}
