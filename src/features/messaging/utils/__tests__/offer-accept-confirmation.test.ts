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

  it('names the buyer to the seller who is accepting', () => {
    const { message } = acceptOfferConfirmation({
      amountCents: 1800,
      itemTitle: 'Rapala spoon lot',
      buyerName: 'Bo',
      confirmerRole: 'seller',
    });
    expect(message).toMatch(
      new RegExp(`^Bo gets ${OFFER_CHECKOUT_WINDOW_HOURS} hours to check out at this price\\.`),
    );
  });

  it("speaks to the buyer accepting a seller's counter-offer, never about them", () => {
    const { title, message } = acceptOfferConfirmation({
      amountCents: 1800,
      itemTitle: 'Rapala spoon lot',
      buyerName: 'Bo',
      confirmerRole: 'buyer',
    });
    expect(title).toBe('Accept $18.00 for Rapala spoon lot?');
    expect(message).toBe(
      `You'll have ${OFFER_CHECKOUT_WINDOW_HOURS} hours to check out at this price. The item stays for sale until someone checks out, so another buyer can still get it first.`,
    );
    expect(message).not.toContain('Bo');
  });
});
