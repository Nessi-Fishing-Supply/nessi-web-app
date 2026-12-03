import { describe, expect, it } from 'vitest';
import { OFFER_CHECKOUT_WINDOW_HOURS } from '../offer-validation';
import { acceptOfferConfirmation } from '../offer-accept-confirmation';

describe('acceptOfferConfirmation (verify-seller #8)', () => {
  it('states the commitment: the price, the item, the buyer and the checkout window', () => {
    expect(
      acceptOfferConfirmation({
        amountCents: 1800,
        itemTitle: 'Rapala spoon lot',
        buyerName: 'Bo',
      }),
    ).toEqual({
      title: 'Accept $18.00 for Rapala spoon lot?',
      message: `Bo gets ${OFFER_CHECKOUT_WINDOW_HOURS} hours to check out at this price. The item stays for sale until someone checks out, so another buyer can still get it first.`,
    });
  });

  it('reads the window from the offers constant, never its own number', () => {
    const { message } = acceptOfferConfirmation({
      amountCents: 100,
      itemTitle: 'x',
      buyerName: 'y',
    });
    expect(message).toContain(`${OFFER_CHECKOUT_WINDOW_HOURS} hours`);
  });

  it('still reads as a sentence without a title or a name', () => {
    expect(acceptOfferConfirmation({ amountCents: 1800, itemTitle: '', buyerName: null })).toEqual({
      title: 'Accept $18.00 for this item?',
      message: `The buyer gets ${OFFER_CHECKOUT_WINDOW_HOURS} hours to check out at this price. The item stays for sale until someone checks out, so another buyer can still get it first.`,
    });
  });
});
