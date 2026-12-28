import { describe, expect, it } from 'vitest';
import {
  describeListingFulfillment,
  getFulfillmentOptions,
  pickupLocationLabel,
  resolveFulfillment,
} from '@/features/listings/utils/fulfillment';

const base = {
  shipping_paid_by: null as 'buyer' | 'seller' | 'split' | null,
  shipping_price_cents: null as number | null,
  local_pickup: false,
  location_city: 'Austin',
  location_state: 'TX',
};

describe('getFulfillmentOptions', () => {
  it('reads shipping from shipping_paid_by and pickup from local_pickup', () => {
    expect(getFulfillmentOptions({ ...base, shipping_paid_by: 'buyer' })).toEqual({
      ships: true,
      pickup: false,
    });
    expect(getFulfillmentOptions({ ...base, local_pickup: true })).toEqual({
      ships: false,
      pickup: true,
    });
    expect(
      getFulfillmentOptions({ ...base, shipping_paid_by: 'seller', local_pickup: true }),
    ).toEqual({ ships: true, pickup: true });
  });

  it('treats a missing local_pickup as no pickup', () => {
    expect(getFulfillmentOptions({ shipping_paid_by: 'buyer' })).toEqual({
      ships: true,
      pickup: false,
    });
  });
});

describe('resolveFulfillment', () => {
  const both = { ...base, shipping_paid_by: 'buyer' as const, local_pickup: true };

  it('honors the buyer choice when the listing offers it', () => {
    expect(resolveFulfillment(both, 'pickup')).toBe('pickup');
    expect(resolveFulfillment(both, 'shipping')).toBe('shipping');
  });

  it('defaults to shipping when the listing ships, pickup when it only offers pickup', () => {
    expect(resolveFulfillment(both, null)).toBe('shipping');
    expect(resolveFulfillment({ ...base, local_pickup: true }, null)).toBe('pickup');
  });

  it('ignores a choice the listing no longer offers', () => {
    expect(resolveFulfillment({ ...base, shipping_paid_by: 'buyer' }, 'pickup')).toBe('shipping');
    expect(resolveFulfillment({ ...base, local_pickup: true }, 'shipping')).toBe('pickup');
  });

  it('returns null when the listing offers neither', () => {
    expect(resolveFulfillment(base, null)).toBeNull();
    expect(resolveFulfillment(base, 'pickup')).toBeNull();
  });
});

describe('pickupLocationLabel', () => {
  it('is "city, state", or whichever part exists, never a street', () => {
    expect(pickupLocationLabel(base)).toBe('Austin, TX');
    expect(pickupLocationLabel({ location_city: null, location_state: 'TX' })).toBe('TX');
    expect(pickupLocationLabel({ location_city: ' ', location_state: null })).toBeNull();
  });
});

describe('describeListingFulfillment', () => {
  it('describes pickup only with the place', () => {
    expect(describeListingFulfillment({ ...base, local_pickup: true })).toBe(
      'Local Pickup in Austin, TX',
    );
    expect(
      describeListingFulfillment({
        ...base,
        local_pickup: true,
        location_city: null,
        location_state: null,
      }),
    ).toBe('Local Pickup Only');
  });

  it('adds pickup after the shipping terms when both are offered', () => {
    expect(
      describeListingFulfillment({
        ...base,
        shipping_paid_by: 'buyer',
        shipping_price_cents: 4500,
        local_pickup: true,
      }),
    ).toBe('Shipping $45 · or local pickup in Austin, TX');
    expect(
      describeListingFulfillment({ ...base, shipping_paid_by: 'seller', local_pickup: true }),
    ).toBe('Free Shipping · or local pickup in Austin, TX');
  });

  it('says where a shipped-only item ships from', () => {
    expect(describeListingFulfillment({ ...base, shipping_paid_by: 'seller' })).toBe(
      'Free Shipping · Ships from Austin, TX',
    );
  });

  it('asks for a quote when the buyer pays and no rate is set, since checkout cannot price it', () => {
    expect(describeListingFulfillment({ ...base, shipping_paid_by: 'buyer' })).toBe(
      'Shipping quoted by the seller · Ships from Austin, TX',
    );
  });

  it('points to the seller when nothing is offered', () => {
    expect(describeListingFulfillment(base)).toBe('Message the seller about delivery');
  });
});
