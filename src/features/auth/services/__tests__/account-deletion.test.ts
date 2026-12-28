import { describe, it, expect, vi } from 'vitest';
import {
  deleteAccount,
  messageImagePaths,
  type AccountDeletionRepo,
} from '@/features/auth/services/account-deletion';

const USER = 'user-1';
const PUBLIC = 'http://127.0.0.1:54421/storage/v1/object/public';

type Tree = Record<string, Record<string, string[]>>;

/** A repo whose storage is a tree: bucket → prefix → entries (a trailing "/" marks a folder). */
function makeRepo(overrides: Partial<AccountDeletionRepo> = {}, tree: Tree = {}) {
  const calls: string[] = [];
  const repo: AccountDeletionRepo = {
    activeShops: vi.fn(async () => []),
    inFlightOrders: vi.fn(async () => []),
    ownedShops: vi.fn(async () => []),
    keptListingIds: vi.fn(async () => new Set<string>()),
    shopListingPhotos: vi.fn(async () => []),
    sentMessageMetadata: vi.fn(async () => []),
    listFolder: vi.fn(async (bucket: string, prefix: string) =>
      (tree[bucket]?.[prefix] ?? []).map((entry) => ({
        name: entry.replace(/\/$/, ''),
        isFolder: entry.endsWith('/'),
      })),
    ),
    deleteUser: vi.fn(async () => {
      calls.push('deleteUser');
      return { error: null };
    }),
    removeObjects: vi.fn(async (bucket: string, paths: string[]) => {
      calls.push(`remove:${bucket}:${paths.join(',')}`);
    }),
    ...overrides,
  };
  return { repo, calls };
}

describe('deleteAccount — refuses before touching anything', () => {
  it('refuses while the member owns an active shop', async () => {
    const { repo, calls } = makeRepo({
      activeShops: vi.fn(async () => [{ id: 's1', shop_name: 'Osprey Tackle' }]),
    });
    const result = await deleteAccount(repo, USER);
    expect(result).toMatchObject({ ok: false, reason: 'BLOCKED' });
    if (!result.ok && result.reason === 'BLOCKED') {
      expect(result.blockers.shops).toEqual([{ id: 's1', shop_name: 'Osprey Tackle' }]);
    }
    expect(calls).toEqual([]);
  });

  it('refuses while an order is in flight, naming each order and where to find it', async () => {
    const { repo, calls } = makeRepo({
      inFlightOrders: vi.fn(async () => [
        { id: 'o1', buyer_id: USER, seller_id: 'x', status: 'shipped', title: 'Shimano reel' },
        { id: 'o2', buyer_id: 'y', seller_id: USER, status: 'paid', title: 'Fly rod' },
        { id: 'o3', buyer_id: USER, seller_id: 'z', status: 'disputed', title: 'Waders' },
      ]),
    });
    const result = await deleteAccount(repo, USER);
    expect(calls).toEqual([]);
    expect(result.ok).toBe(false);
    if (!result.ok && result.reason === 'BLOCKED') {
      expect(result.blockers.orders).toEqual([
        {
          id: 'o1',
          role: 'buyer',
          title: 'Shimano reel',
          state: 'On Its Way',
          href: '/dashboard/orders?orderId=o1',
        },
        {
          id: 'o2',
          role: 'seller',
          title: 'Fly rod',
          state: 'To Ship',
          href: '/dashboard/sales?orderId=o2',
        },
        {
          id: 'o3',
          role: 'buyer',
          title: 'Waders',
          state: 'Under Review',
          href: '/dashboard/orders?orderId=o3',
        },
      ]);
    }
  });

  it('words every order as its order page does, so a pickup is never "waiting to ship"', async () => {
    const pickup = {
      buyer_id: USER,
      seller_id: 'x',
      status: 'paid',
      fulfillment_method: 'pickup',
      created_at: new Date().toISOString(),
    };
    const { repo } = makeRepo({
      inFlightOrders: vi.fn(async () => [
        { ...pickup, id: 'p1', title: 'Kayak' },
        { ...pickup, id: 'p2', title: 'Cooler', buyer_id: 'y', seller_id: USER },
      ]),
    });
    const result = await deleteAccount(repo, USER);
    if (result.ok || result.reason !== 'BLOCKED') throw new Error('expected BLOCKED');
    const states = result.blockers.orders.map((o) => o.state);
    expect(states).toEqual(['Arrange Pickup', 'Arrange Pickup']);
    expect(states.join(' ')).not.toMatch(/ship/i);
  });

  it('reports shops and orders together, so the member sees everything at once', async () => {
    const { repo } = makeRepo({
      activeShops: vi.fn(async () => [{ id: 's1', shop_name: 'Osprey' }]),
      inFlightOrders: vi.fn(async () => [
        { id: 'o1', buyer_id: USER, seller_id: 'x', status: 'delivered', title: 'Reel' },
      ]),
    });
    const result = await deleteAccount(repo, USER);
    if (result.ok || result.reason !== 'BLOCKED') throw new Error('expected BLOCKED');
    expect(result.blockers.shops).toHaveLength(1);
    expect(result.blockers.orders).toHaveLength(1);
  });

  it('removes no storage when the auth delete fails', async () => {
    const { repo, calls } = makeRepo(
      { deleteUser: vi.fn(async () => ({ error: 'database error' })) },
      { 'listing-images': { [USER]: ['l1/'], [`${USER}/l1`]: ['a.webp'] } },
    );
    const result = await deleteAccount(repo, USER);
    expect(result).toEqual({ ok: false, reason: 'FAILED', error: 'database error' });
    expect(calls.filter((c) => c.startsWith('remove'))).toEqual([]);
  });
});

describe('deleteAccount — storage cleanup after the delete', () => {
  it('deletes the user first, then the avatar, listing photos (thumbs included) and sent message photos', async () => {
    const { repo, calls } = makeRepo(
      {
        sentMessageMetadata: vi.fn(async () => [
          { images: [{ url: `${PUBLIC}/message-images/threads/t1/m1/p1.webp` }] },
          null,
          { offer_id: 'x' },
        ]),
      },
      {
        'listing-images': {
          [USER]: ['l1/', 'l2/'],
          [`${USER}/l1`]: ['a.webp', 'thumbs/'],
          [`${USER}/l1/thumbs`]: ['a.webp'],
          [`${USER}/l2`]: ['b.webp'],
        },
      },
    );
    const result = await deleteAccount(repo, USER);
    expect(result).toEqual({ ok: true });
    expect(calls[0]).toBe('deleteUser');
    expect(calls).toContain(`remove:profile-assets:members/${USER}/avatar.webp`);
    expect(calls).toContain(
      `remove:listing-images:${USER}/l1/a.webp,${USER}/l1/thumbs/a.webp,${USER}/l2/b.webp`,
    );
    expect(calls).toContain('remove:message-images:threads/t1/m1/p1.webp');
  });

  it('keeps the photos of a listing someone bought, so their order still shows it', async () => {
    const { repo, calls } = makeRepo(
      { keptListingIds: vi.fn(async () => new Set(['sold'])) },
      {
        'listing-images': {
          [USER]: ['sold/', 'unsold/'],
          [`${USER}/sold`]: ['s.webp'],
          [`${USER}/unsold`]: ['u.webp'],
        },
      },
    );
    await deleteAccount(repo, USER);
    expect(calls).toContain(`remove:listing-images:${USER}/unsold/u.webp`);
    expect(calls.join('\n')).not.toContain('sold/s.webp');
  });

  it("removes a former shop's avatar, banner and unsold listing photos", async () => {
    const { repo, calls } = makeRepo({
      ownedShops: vi.fn(async () => [
        { id: 'shop1', hero_banner_url: `${PUBLIC}/profile-assets/shops/shop1/hero-banner.webp` },
      ]),
      keptListingIds: vi.fn(async () => new Set(['sold'])),
      shopListingPhotos: vi.fn(async () => [
        {
          listing_id: 'l9',
          image_url: `${PUBLIC}/listing-images/owner/l9/x.webp`,
          thumbnail_url: `${PUBLIC}/listing-images/owner/l9/thumbs/x.webp`,
        },
        {
          listing_id: 'sold',
          image_url: `${PUBLIC}/listing-images/owner/sold/y.webp`,
          thumbnail_url: null,
        },
      ]),
    });
    await deleteAccount(repo, USER);
    expect(calls).toContain(
      `remove:profile-assets:members/${USER}/avatar.webp,shops/shop1/avatar.webp,shops/shop1/hero-banner.webp`,
    );
    expect(calls).toContain('remove:listing-images:owner/l9/x.webp,owner/l9/thumbs/x.webp');
  });

  it('still succeeds when storage cleanup throws', async () => {
    const { repo } = makeRepo({
      removeObjects: vi.fn(async () => {
        throw new Error('storage down');
      }),
    });
    expect(await deleteAccount(repo, USER)).toEqual({ ok: true });
  });
});

describe('messageImagePaths', () => {
  it('reads message-images paths from message metadata and ignores everything else', () => {
    expect(
      messageImagePaths([
        { images: [{ url: `${PUBLIC}/message-images/threads/t/m/a.webp` }, { url: 'nope' }] },
        { images: 'not-an-array' },
        'string',
        null,
      ]),
    ).toEqual(['threads/t/m/a.webp']);
  });

  it('reads the stored path of a photo sent since the bucket went private', () => {
    expect(messageImagePaths([{ images: [{ path: 'threads/t/m/b.webp', width: 1 }] }])).toEqual([
      'threads/t/m/b.webp',
    ]);
  });
});

describe('no order can still be waiting to pay out when an account is deleted', () => {
  it('blocks deletion in every status a release can still start from', async () => {
    const { IN_FLIGHT_ORDER_STATUSES } = await import('../account-deletion');
    const { RELEASABLE_STATUSES, buyerAcceptStatuses } =
      await import('@/features/orders/utils/lifecycle');
    const releasableFrom = new Set([
      'paid',
      ...RELEASABLE_STATUSES,
      ...buyerAcceptStatuses('shipping'),
      ...buyerAcceptStatuses('pickup'),
      'disputed',
    ]);
    for (const status of releasableFrom) {
      expect(IN_FLIGHT_ORDER_STATUSES as readonly string[]).toContain(status);
    }
  });
});
