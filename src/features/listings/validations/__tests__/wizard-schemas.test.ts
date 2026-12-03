import { describe, expect, it } from 'vitest';
import {
  detailsSchema,
  findChangedListingProblem,
  findListingProblem,
  listingRowToWizardData,
  priceProblem,
  pricingSchema,
  shippingSchema,
  stepProblem,
  type WizardListingData,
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

describe('one check for both wizards and the API', () => {
  const valid: WizardListingData = {
    photoCount: 3,
    category: 'rods',
    condition: 'like_new',
    title: 'Sage X 9ft 5wt fly rod',
    description: 'Fished one season, no nicks, original tube and sock.',
    priceCents: 45000,
    shippingPreference: 'ship',
    shippingPaidBy: 'buyer',
    weightOz: 24,
    shippingPriceCents: 1800,
    localPickup: false,
    locationCity: '',
    locationState: '',
    attributes: {},
  };

  it('an empty price says "Price is required" in the schema, the same words as the field', () => {
    expect(priceProblem(0)).toBe('Price is required');
    expect(findListingProblem({ ...valid, priceCents: 0 })).toEqual({
      step: 4,
      errors: { priceCents: 'Price is required' },
    });
    expect(stepProblem(4, { ...valid, priceCents: 50 })?.errors.priceCents).toBe(
      'Price must be at least $1.00',
    );
  });

  it('a buyer-paid listing with its weight cleared is refused, on the Shipping step', () => {
    expect(findListingProblem(valid)).toBeNull();
    expect(findListingProblem({ ...valid, weightOz: 0 })).toEqual({
      step: 5,
      errors: { weightOz: 'Add the package weight' },
    });
  });

  it('an edit is refused for what it broke, not for an older gap it did not touch', () => {
    const before = { ...valid, photoCount: 1 };
    // A price change on a one-photo listing goes through.
    expect(findChangedListingProblem(before, { ...before, priceCents: 40000 })).toBeNull();
    // Clearing the weight does not.
    expect(findChangedListingProblem(before, { ...before, weightOz: 0 })).toEqual({
      step: 5,
      errors: { weightOz: 'Add the package weight' },
    });
    // A field that was already wrong and is changed, still wrong, is refused too.
    const shortTitle = { ...valid, title: 'Rod' };
    expect(findChangedListingProblem(shortTitle, { ...shortTitle, title: 'Rod!' })?.step).toBe(3);
  });

  it('reads a stored row the way the wizards do', () => {
    const data = listingRowToWizardData({
      category: 'rods',
      condition: 'like_new',
      title: valid.title,
      description: valid.description,
      price_cents: 45000,
      shipping_paid_by: null,
      weight_oz: null,
      shipping_price_cents: null,
      local_pickup: true,
      location_city: 'Austin',
      location_state: 'TX',
      attributes: {},
      photoCount: 2,
    });
    expect(data.shippingPreference).toBe('local_pickup');
    expect(findListingProblem(data)).toBeNull();
  });
});
