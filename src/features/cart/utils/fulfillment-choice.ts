import {
  getFulfillmentOptions,
  type FulfillmentFields,
  type FulfillmentMethod,
} from '@/features/listings/utils/fulfillment';

/**
 * Whether a buyer may pick `choice` for a cart line. Server-side guard for
 * `PATCH /api/cart/[id]` with `{ fulfillment_method }`: the method must be one the listing offers.
 */
export function checkFulfillmentChoice(
  listing: FulfillmentFields,
  choice: unknown,
): { ok: true; value: FulfillmentMethod } | { ok: false; reason: string } {
  if (choice !== 'shipping' && choice !== 'pickup') {
    return { ok: false, reason: 'Choose shipping or local pickup.' };
  }
  const { ships, pickup } = getFulfillmentOptions(listing);
  if (choice === 'pickup' && !pickup) {
    return { ok: false, reason: 'The seller does not offer local pickup for this item.' };
  }
  if (choice === 'shipping' && !ships) {
    return { ok: false, reason: 'This item is local pickup only.' };
  }
  return { ok: true, value: choice };
}
