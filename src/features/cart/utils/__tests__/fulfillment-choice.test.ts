import { describe, expect, it } from 'vitest';
import { checkFulfillmentChoice } from '../fulfillment-choice';

describe('checkFulfillmentChoice', () => {
  const both = { shipping_paid_by: 'buyer', local_pickup: true };

  it('accepts a method the listing offers', () => {
    expect(checkFulfillmentChoice(both, 'pickup')).toEqual({ ok: true, value: 'pickup' });
    expect(checkFulfillmentChoice(both, 'shipping')).toEqual({ ok: true, value: 'shipping' });
  });

  it('refuses pickup on a listing that only ships, and shipping on a pickup-only one', () => {
    expect(
      checkFulfillmentChoice({ shipping_paid_by: 'seller', local_pickup: false }, 'pickup').ok,
    ).toBe(false);
    expect(
      checkFulfillmentChoice({ shipping_paid_by: null, local_pickup: true }, 'shipping').ok,
    ).toBe(false);
  });

  it('refuses anything that is not a method', () => {
    expect(checkFulfillmentChoice(both, 'drone').ok).toBe(false);
    expect(checkFulfillmentChoice(both, undefined).ok).toBe(false);
  });
});
