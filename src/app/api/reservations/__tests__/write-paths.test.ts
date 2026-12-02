import { describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));

import * as collection from '../route';
import * as single from '../[listingId]/route';

/**
 * A hold can only come from starting a checkout (`POST /api/checkout`), which validates the cart,
 * prices it and records the checkout the hold belongs to. The public endpoints that created or
 * extended holds directly let any signed-in member take any listing off sale with no checkout.
 */
describe('/api/reservations write paths', () => {
  it('offers no way to create a hold', () => {
    expect('POST' in collection).toBe(false);
  });

  it('offers no way to extend a hold', () => {
    expect('PATCH' in single).toBe(false);
  });

  it('still lets a shopper read and release their own holds', () => {
    expect(typeof collection.GET).toBe('function');
    expect(typeof collection.DELETE).toBe('function');
    expect(typeof single.DELETE).toBe('function');
  });
});
