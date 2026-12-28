import { beforeEach, describe, expect, it, vi } from 'vitest';

const getUser = vi.fn();
const removeFromCartServer = vi.fn();
const releaseReservationsForListingsServer = vi.fn();

vi.mock('@/libs/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser } }),
}));
vi.mock('@/features/cart/services/cart-server', () => ({
  removeFromCartServer: (...args: unknown[]) => removeFromCartServer(...args),
  updateCartFulfillmentServer: vi.fn(),
  updateCartQuantityServer: vi.fn(),
}));
vi.mock('@/features/reservations/services/reservation-server', () => ({
  releaseReservationsForListingsServer: (...args: unknown[]) =>
    releaseReservationsForListingsServer(...args),
}));

import { DELETE } from '../route';

const call = () =>
  DELETE(new Request('http://localhost/api/cart/item-1', { method: 'DELETE' }), {
    params: Promise.resolve({ id: 'item-1' }),
  });

describe('DELETE /api/cart/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUser.mockResolvedValue({ data: { user: { id: 'buyer-1' } } });
    removeFromCartServer.mockResolvedValue({ listingId: 'listing-9' });
    releaseReservationsForListingsServer.mockResolvedValue(undefined);
  });

  it('releases the buyer’s checkout hold on the listing it removes', async () => {
    const res = await call();

    expect(res.status).toBe(200);
    expect(removeFromCartServer).toHaveBeenCalledWith('buyer-1', 'item-1');
    expect(releaseReservationsForListingsServer).toHaveBeenCalledWith('buyer-1', ['listing-9']);
  });

  it('still removes the item when the hold cannot be released', async () => {
    releaseReservationsForListingsServer.mockRejectedValue(new Error('db down'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await call();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    errorSpy.mockRestore();
  });

  it('releases nothing when the item is not in the cart', async () => {
    removeFromCartServer.mockRejectedValue(new Error('Cart item not found'));

    const res = await call();

    expect(res.status).toBe(404);
    expect(releaseReservationsForListingsServer).not.toHaveBeenCalled();
  });

  it('releases nothing for a guest', async () => {
    getUser.mockResolvedValue({ data: { user: null } });

    const res = await call();

    expect(res.status).toBe(401);
    expect(removeFromCartServer).not.toHaveBeenCalled();
    expect(releaseReservationsForListingsServer).not.toHaveBeenCalled();
  });
});
