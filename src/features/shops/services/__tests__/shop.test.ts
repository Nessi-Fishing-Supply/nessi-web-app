// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/libs/supabase/client', () => ({
  createClient: vi.fn(),
}));

vi.mock('@/libs/fetch', () => ({
  del: vi.fn(),
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}));

import { del, patch } from '@/libs/fetch';
import { mockChain } from '@/test-utils/supabase-mock';
import {
  getShop,
  getShopBySlug,
  getShopsByOwner,
  createShop,
  deleteShop,
  updateShop,
  checkShopSlugAvailable,
} from '../shop';

const mockShop = {
  id: 'shop-1',
  shop_name: 'Tackle Box',
  slug: 'tackle-box',
  description: 'Great fishing gear',
  owner_id: 'member-1',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  deleted_at: null,
  avatar_url: null,
  hero_banner_url: null,
  stripe_account_id: null,
  is_stripe_connected: false,
  stripe_onboarding_status: null,
  stripe_subscription_id: null,
  subscription_status: null,
  subscription_tier: null,
  average_rating: null,
  review_count: 0,
  total_transactions: 0,
  is_verified: false,
};

beforeEach(() => {
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// getShop
// ---------------------------------------------------------------------------

describe('getShop', () => {
  it('returns the shop when found', async () => {
    const c = mockChain(['from', 'select', 'eq', 'single'], { data: mockShop, error: null });

    const result = await getShop('shop-1');

    expect(result).toEqual(mockShop);
    expect(c.from).toHaveBeenCalledWith('shops');
    expect(c.select).toHaveBeenCalledWith('*');
    expect(c.eq).toHaveBeenCalledWith('id', 'shop-1');
  });

  it('returns null when shop is not found (PGRST116)', async () => {
    mockChain(['from', 'select', 'eq', 'single'], {
      data: null,
      error: { code: 'PGRST116', message: 'Row not found' },
    });

    await expect(getShop('nonexistent')).resolves.toBeNull();
  });

  it('throws when Supabase returns a non-PGRST116 error', async () => {
    mockChain(['from', 'select', 'eq', 'single'], {
      data: null,
      error: { code: '42501', message: 'Permission denied' },
    });

    await expect(getShop('shop-1')).rejects.toThrow('Failed to fetch shop: Permission denied');
  });
});

// ---------------------------------------------------------------------------
// getShopBySlug
// ---------------------------------------------------------------------------

describe('getShopBySlug', () => {
  it('returns the shop when found by slug', async () => {
    const c = mockChain(['from', 'select', 'eq', 'is', 'single'], { data: mockShop, error: null });

    const result = await getShopBySlug('tackle-box');

    expect(result).toEqual(mockShop);
    expect(c.from).toHaveBeenCalledWith('shops');
    expect(c.eq).toHaveBeenCalledWith('slug', 'tackle-box');
    expect(c.is).toHaveBeenCalledWith('deleted_at', null);
  });

  it('returns null when shop is not found (PGRST116)', async () => {
    mockChain(['from', 'select', 'eq', 'is', 'single'], {
      data: null,
      error: { code: 'PGRST116', message: 'Row not found' },
    });

    await expect(getShopBySlug('unknown-slug')).resolves.toBeNull();
  });

  it('throws when Supabase returns a non-PGRST116 error', async () => {
    mockChain(['from', 'select', 'eq', 'is', 'single'], {
      data: null,
      error: { code: '42501', message: 'Permission denied' },
    });

    await expect(getShopBySlug('tackle-box')).rejects.toThrow(
      'Failed to fetch shop by slug: Permission denied',
    );
  });
});

// ---------------------------------------------------------------------------
// getShopsByOwner
// ---------------------------------------------------------------------------

describe('getShopsByOwner', () => {
  it('returns array of shops owned by a member', async () => {
    const c = mockChain(['from', 'select', 'eq', 'is'], { data: [mockShop], error: null });

    const result = await getShopsByOwner('member-1');

    expect(result).toEqual([mockShop]);
    expect(c.from).toHaveBeenCalledWith('shops');
    expect(c.eq).toHaveBeenCalledWith('owner_id', 'member-1');
    expect(c.is).toHaveBeenCalledWith('deleted_at', null);
  });

  it('throws when Supabase returns an error', async () => {
    mockChain(['from', 'select', 'eq', 'is'], { data: null, error: { message: 'Database error' } });

    await expect(getShopsByOwner('member-1')).rejects.toThrow(
      'Failed to fetch shops by owner: Database error',
    );
  });
});

// ---------------------------------------------------------------------------
// createShop
// ---------------------------------------------------------------------------

describe('createShop', () => {
  it('returns the created shop on success', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ shop: mockShop }), { status: 200 }),
    );

    const result = await createShop({
      shopName: 'Tackle Box',
      slug: 'tackle-box',
      description: 'Great fishing gear',
      ownerId: 'member-1',
    });

    expect(result).toEqual(mockShop);
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/shops',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });

  it('throws the server error message when the response is not ok', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Slug already taken' }), { status: 409 }),
    );

    await expect(
      createShop({
        shopName: 'Tackle Box',
        slug: 'tackle-box',
        ownerId: 'member-1',
      }),
    ).rejects.toThrow('Slug already taken');
  });

  it('throws a fallback error message when the response has no error field', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({}), { status: 500 }),
    );

    await expect(
      createShop({
        shopName: 'Tackle Box',
        slug: 'tackle-box',
        ownerId: 'member-1',
      }),
    ).rejects.toThrow('Failed to create shop');
  });
});

// ---------------------------------------------------------------------------
// deleteShop
// ---------------------------------------------------------------------------

describe('deleteShop', () => {
  it('calls del with the correct API route', async () => {
    vi.mocked(del).mockResolvedValueOnce(undefined as any);

    await deleteShop('shop-1');

    expect(del).toHaveBeenCalledWith('/api/shops/shop-1');
    expect(del).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// updateShop
// ---------------------------------------------------------------------------

describe('updateShop', () => {
  it('routes text fields through API and returns updated shop', async () => {
    const updatedShop = { ...mockShop, shop_name: 'Updated Tackle Box' };
    vi.mocked(patch).mockResolvedValueOnce(updatedShop);

    const result = await updateShop('shop-1', { shop_name: 'Updated Tackle Box' });

    expect(result).toEqual(updatedShop);
    expect(patch).toHaveBeenCalledWith('/api/shops/shop-1/profile', {
      shop_name: 'Updated Tackle Box',
    });
  });

  it('uses direct Supabase for non-text fields', async () => {
    const updatedShop = { ...mockShop, avatar_url: 'https://example.com/avatar.webp' };
    const c = mockChain(['from', 'update', 'eq', 'select', 'single'], {
      data: updatedShop,
      error: null,
    });

    const result = await updateShop('shop-1', { avatar_url: 'https://example.com/avatar.webp' });

    expect(result).toEqual(updatedShop);
    expect(c.from).toHaveBeenCalledWith('shops');
    expect(patch).not.toHaveBeenCalled();
  });

  it('throws when API call fails for text fields', async () => {
    vi.mocked(patch).mockRejectedValueOnce(new Error('Row not found'));

    await expect(updateShop('shop-1', { shop_name: 'New Name' })).rejects.toThrow('Row not found');
  });

  it('throws when Supabase fails for non-text fields', async () => {
    mockChain(['from', 'update', 'eq', 'select', 'single'], {
      data: null,
      error: { message: 'Row not found' },
    });

    await expect(
      updateShop('shop-1', { avatar_url: 'https://example.com/avatar.webp' }),
    ).rejects.toThrow('Failed to update shop: Row not found');
  });
});

// ---------------------------------------------------------------------------
// checkShopSlugAvailable
// ---------------------------------------------------------------------------

describe('checkShopSlugAvailable', () => {
  it('returns true when the slug is available (empty result set)', async () => {
    const c = mockChain(['from', 'select', 'eq', 'limit'], { data: [], error: null });

    const result = await checkShopSlugAvailable('new-slug');

    expect(result).toBe(true);
    expect(c.from).toHaveBeenCalledWith('slugs');
    expect(c.select).toHaveBeenCalledWith('slug');
    expect(c.eq).toHaveBeenCalledWith('slug', 'new-slug');
    expect(c.limit).toHaveBeenCalledWith(1);
  });

  it('returns false when the slug is taken (non-empty result set)', async () => {
    mockChain(['from', 'select', 'eq', 'limit'], { data: [{ slug: 'tackle-box' }], error: null });

    await expect(checkShopSlugAvailable('tackle-box')).resolves.toBe(false);
  });

  it('throws when Supabase returns an error', async () => {
    mockChain(['from', 'select', 'eq', 'limit'], {
      data: null,
      error: { message: 'Table not found' },
    });

    await expect(checkShopSlugAvailable('some-slug')).rejects.toThrow(
      'Failed to check shop slug availability: Table not found',
    );
  });
});

// Audit SS-B8: these three went out through raw fetch with no X-Nessi-Context, so the API refused
// them even for the owner. They must go through the context-aware wrapper.
describe('shop asset and member calls use the context-aware fetch wrapper', () => {
  beforeEach(() => vi.clearAllMocks());

  it('removeShopMember deletes through del()', async () => {
    const { removeShopMember } = await import('../shop');
    vi.mocked(del).mockResolvedValue({ success: true });
    await removeShopMember('shop-1', 'member-2');
    expect(del).toHaveBeenCalledWith('/api/shops/shop-1/members/member-2');
  });

  it('uploadShopAvatar posts the form through post() and busts the cached image', async () => {
    const { uploadShopAvatar } = await import('../shop');
    const { post } = await import('@/libs/fetch');
    vi.mocked(post).mockResolvedValue({ url: 'https://x/shops/shop-1/avatar.webp' });
    const url = await uploadShopAvatar('shop-1', new Blob(['x']));
    const [path, form] = vi.mocked(post).mock.calls[0];
    expect(path).toBe('/api/shops/avatar');
    expect((form as FormData).get('shopId')).toBe('shop-1');
    expect(url).toMatch(/^https:\/\/x\/shops\/shop-1\/avatar\.webp\?v=\d+$/);
  });

  it('uploadShopHeroBanner posts the form through post()', async () => {
    const { uploadShopHeroBanner } = await import('../shop');
    const { post } = await import('@/libs/fetch');
    vi.mocked(post).mockResolvedValue({ url: 'https://x/shops/shop-1/hero-banner.webp' });
    await uploadShopHeroBanner('shop-1', new Blob(['x']));
    expect(vi.mocked(post).mock.calls[0][0]).toBe('/api/shops/hero-banner');
  });
});
