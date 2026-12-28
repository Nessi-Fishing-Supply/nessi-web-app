// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/libs/shop-permissions', () => ({ canManageListing: vi.fn() }));
vi.mock('@/features/listings/utils/listing-photo-variants', () => ({
  renderListingThumbnail: vi.fn(async () => Buffer.from('thumb')),
}));

import { createClient } from '@/libs/supabase/server';
import { canManageListing } from '@/libs/shop-permissions';
import { renderListingThumbnail } from '@/features/listings/utils/listing-photo-variants';
import { PATCH } from '../route';

const STORAGE = 'http://storage.test/storage/v1/object/public/listing-images';
const FULL = `${STORAGE}/user-1/listing-1/full.webp`;
const OLD_THUMB = `${STORAGE}/user-1/listing-1/thumbs/full.webp`;

type Row = Record<string, unknown>;

/**
 * A Supabase client that answers from two rows and records every write. Each query builder is a
 * thenable chain, so whichever of `maybeSingle` / `single` / `await` ends it gets the same row.
 */
function makeClient({
  user = { id: 'user-1' } as { id: string } | null,
  listing = {
    id: 'listing-1',
    seller_id: 'user-1',
    shop_id: null,
    cover_photo_url: OLD_THUMB,
  } as Row | null,
  photo = {
    id: 'photo-1',
    listing_id: 'listing-1',
    image_url: FULL,
    thumbnail_url: OLD_THUMB,
    focal_x: 50,
    focal_y: 50,
  } as Row | null,
} = {}) {
  const updates: { table: string; values: Row }[] = [];
  const uploads: string[] = [];
  const removed: string[][] = [];

  const from = vi.fn((table: string) => {
    let pending: Row | null = null;
    const builder: Record<string, unknown> = {};
    const result = () => {
      if (table === 'listings') return { data: listing, error: null };
      return { data: photo ? { ...photo, ...pending } : null, error: null };
    };
    Object.assign(builder, {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      is: vi.fn(() => builder),
      update: vi.fn((values: Row) => {
        pending = values;
        updates.push({ table, values });
        return builder;
      }),
      maybeSingle: vi.fn(async () => result()),
      single: vi.fn(async () => result()),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(result()).then(resolve),
    });
    return builder;
  });

  const storage = {
    from: vi.fn(() => ({
      getPublicUrl: vi.fn((path: string) => ({ data: { publicUrl: `${STORAGE}/${path}` } })),
      upload: vi.fn(async (path: string) => {
        uploads.push(path);
        return { error: null };
      }),
      remove: vi.fn(async (paths: string[]) => {
        removed.push(paths);
        return { error: null };
      }),
    })),
  };

  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: vi.fn(async () => ({ data: { user } })) },
    from,
    storage,
  } as never);

  return { updates, uploads, removed };
}

function patch(body: unknown) {
  return PATCH(
    new Request('http://localhost/api/listings/listing-1/photos/photo-1', {
      method: 'PATCH',
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: { 'Content-Type': 'application/json' },
    }),
    { params: Promise.resolve({ id: 'listing-1', photoId: 'photo-1' }) },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(canManageListing).mockResolvedValue(true);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 })),
  );
});

describe('PATCH /api/listings/[id]/photos/[photoId]', () => {
  it('refuses a visitor who is not signed in', async () => {
    const { updates } = makeClient({ user: null });
    const response = await patch({ focal_x: 10, focal_y: 20 });
    expect(response.status).toBe(401);
    expect(updates).toEqual([]);
  });

  it.each([
    ['a value over 100', { focal_x: 101, focal_y: 50 }],
    ['a negative value', { focal_x: 10, focal_y: -1 }],
    ['a fraction', { focal_x: 10.5, focal_y: 50 }],
    ['a missing axis', { focal_x: 10 }],
    ['text', { focal_x: 'left', focal_y: 'top' }],
    ['a body that is not JSON', 'not json'],
  ])('refuses %s without writing anything', async (_label, body) => {
    const { updates, uploads } = makeClient();
    const response = await patch(body);
    expect(response.status).toBe(400);
    expect(updates).toEqual([]);
    expect(uploads).toEqual([]);
  });

  it('answers 404 for a listing that does not exist', async () => {
    makeClient({ listing: null });
    expect((await patch({ focal_x: 10, focal_y: 20 })).status).toBe(404);
  });

  it('refuses a member who may not manage the listing', async () => {
    vi.mocked(canManageListing).mockResolvedValue(false);
    const { updates, uploads } = makeClient();
    const response = await patch({ focal_x: 10, focal_y: 20 });
    expect(response.status).toBe(403);
    expect(canManageListing).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ seller_id: 'user-1', shop_id: null }),
    );
    expect(updates).toEqual([]);
    expect(uploads).toEqual([]);
  });

  it('answers 404 for a photo that is not on this listing', async () => {
    const { updates } = makeClient({ photo: null });
    expect((await patch({ focal_x: 10, focal_y: 20 })).status).toBe(404);
    expect(updates).toEqual([]);
  });

  it('saves the focal point, cuts a new thumbnail around it and moves the cover to it', async () => {
    const { updates, uploads, removed } = makeClient();
    const response = await patch({ focal_x: 20, focal_y: 80 });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(renderListingThumbnail).toHaveBeenCalledWith(expect.any(Buffer), { x: 20, y: 80 });

    // A new object under the acting member's own folder, so its URL changes with its content.
    expect(uploads).toHaveLength(1);
    expect(uploads[0]).toMatch(/^user-1\/listing-1\/thumbs\/[0-9a-f-]{36}\.webp$/);
    expect(uploads[0]).not.toBe('user-1/listing-1/thumbs/full.webp');
    const newUrl = `${STORAGE}/${uploads[0]}`;

    expect(updates).toEqual([
      { table: 'listing_photos', values: { focal_x: 20, focal_y: 80, thumbnail_url: newUrl } },
      { table: 'listings', values: { cover_photo_url: newUrl } },
    ]);
    expect(removed).toEqual([['user-1/listing-1/thumbs/full.webp']]);
    expect(body.photo).toMatchObject({ focal_x: 20, focal_y: 80, thumbnail_url: newUrl });
  });

  it('leaves the cover alone when the photo is not the cover', async () => {
    const { updates } = makeClient({
      listing: {
        id: 'listing-1',
        seller_id: 'user-1',
        shop_id: null,
        cover_photo_url: `${STORAGE}/user-1/listing-1/thumbs/other.webp`,
      },
    });
    await patch({ focal_x: 20, focal_y: 80 });
    expect(updates.map((u) => u.table)).toEqual(['listing_photos']);
  });

  it('never deletes a thumbnail in another member’s folder', async () => {
    const { removed, uploads } = makeClient({
      photo: {
        id: 'photo-1',
        listing_id: 'listing-1',
        image_url: `${STORAGE}/someone-else/listing-1/full.webp`,
        thumbnail_url: `${STORAGE}/someone-else/listing-1/thumbs/full.webp`,
        focal_x: 50,
        focal_y: 50,
      },
    });
    await patch({ focal_x: 20, focal_y: 80 });
    expect(uploads[0]).toMatch(/^user-1\/listing-1\/thumbs\//);
    expect(removed).toEqual([]);
  });

  it('saves the focal point of a photo outside storage without touching thumbnails', async () => {
    const { updates, uploads } = makeClient({
      photo: {
        id: 'photo-1',
        listing_id: 'listing-1',
        image_url: 'https://images.unsplash.com/photo-1',
        thumbnail_url: null,
        focal_x: 50,
        focal_y: 50,
      },
    });
    const response = await patch({ focal_x: 0, focal_y: 100 });
    expect(response.status).toBe(200);
    expect(fetch).not.toHaveBeenCalled();
    expect(uploads).toEqual([]);
    expect(updates).toEqual([{ table: 'listing_photos', values: { focal_x: 0, focal_y: 100 } }]);
  });

  it('writes nothing when the focal point has not changed', async () => {
    const { updates, uploads } = makeClient();
    const response = await patch({ focal_x: 50, focal_y: 50 });
    expect(response.status).toBe(200);
    expect(updates).toEqual([]);
    expect(uploads).toEqual([]);
  });
});
