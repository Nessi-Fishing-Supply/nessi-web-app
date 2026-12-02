import { describe, expect, it } from 'vitest';
import {
  detailsSchema,
  pricingSchema,
  shippingSchema,
} from '@/features/listings/validations/listing';

const valid = (schema: { isValidSync: (v: unknown) => boolean }, value: unknown) =>
  schema.isValidSync(value);

describe('wizard schemas — pickup and shipping price', () => {
  const pricing = { priceCents: 5000, shippingPreference: 'local_pickup' };

  it('pickup only needs a city and state, and nothing about shipping', () => {
    expect(valid(pricingSchema, pricing)).toBe(false);
    expect(valid(pricingSchema, { ...pricing, locationCity: 'Austin', locationState: 'TX' })).toBe(
      true,
    );
  });

  it('shipping needs no pickup place unless pickup is also offered', () => {
    expect(valid(pricingSchema, { priceCents: 5000, shippingPreference: 'ship' })).toBe(true);
    const ship = { weightOz: 40, shippingPaidBy: 'seller' };
    expect(valid(shippingSchema, ship)).toBe(true);
    expect(valid(shippingSchema, { ...ship, localPickup: true })).toBe(false);
    expect(
      valid(shippingSchema, {
        ...ship,
        localPickup: true,
        locationCity: 'Austin',
        locationState: 'TX',
      }),
    ).toBe(true);
  });

  it('a buyer-paid listing needs a shipping price; a seller-paid one does not', () => {
    expect(valid(shippingSchema, { weightOz: 40, shippingPaidBy: 'buyer' })).toBe(false);
    expect(
      valid(shippingSchema, { weightOz: 40, shippingPaidBy: 'buyer', shippingPriceCents: 1200 }),
    ).toBe(true);
  });
});

describe('wizard schemas — attributes', () => {
  const details = {
    title: 'St. Croix Legend Tournament',
    description: 'Fished one season, no nicks on the blank.',
    category: 'rods',
  };

  it('accepts valid attributes for the category and rejects unknown ones', () => {
    expect(valid(detailsSchema, { ...details, attributes: { power: 'Medium' } })).toBe(true);
    expect(valid(detailsSchema, { ...details, attributes: { gear_ratio: '7:1' } })).toBe(false);
  });
});
