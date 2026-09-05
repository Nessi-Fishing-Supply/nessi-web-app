// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { orderReleased } from '../order-released';
import { offerNotification } from '../offer-notification';
import { priceDrop } from '../price-drop';

/**
 * These assert the FORMATTER CHOICE on money that leaves the app, which the formatter's own unit
 * tests cannot: `format.test.ts` proves `formatPriceExact(14000)` is "$140.00", but nothing proved
 * the payout email calls it. It did not — it used the display formatter, so a $140.00 payout was
 * announced to the seller as "Funds of $140". The regression was invisible because both formatters
 * return a valid, correct-looking price.
 *
 * Whole-dollar amounts are the only values that can catch this: any amount with real cents renders
 * identically through both formatters.
 */
describe('transactional email money formatting', () => {
  it('announces a released payout with cents, not as a whole dollar', () => {
    const { html } = orderReleased({
      sellerFirstName: 'Dale',
      listingTitle: 'Shimano Stradic 2500',
      amountCents: 14000,
    });
    expect(html).toContain('$140.00');
    expect(html).not.toMatch(/\$140(?!\.)/);
  });

  it('states an offer amount with cents', () => {
    const { html } = offerNotification({
      type: 'received',
      listingTitle: 'Shimano Stradic 2500',
      amount: 10000,
      senderName: 'Sam',
      threadId: 't1',
    });
    expect(html).toContain('$100.00');
    expect(html).not.toMatch(/\$100(?!\.)/);
  });

  it('keeps the price-drop email on the display formatter', () => {
    // Deliberately NOT the ledger formatter. This email is the design system's own
    // "Was $160 -> now $140" example (docs/design/v1/extraction.md:284), a struck-through old
    // price beside a new one. Padding it to "$160.00 -> $140.00" would misrender that pattern.
    const { html } = priceDrop({
      listingTitle: 'Shimano Stradic 2500',
      oldPriceCents: 16000,
      newPriceCents: 14000,
      listingId: 'l1',
    });
    expect(html).toContain('$160');
    expect(html).toContain('$140');
    expect(html).not.toContain('$140.00');
  });
});
