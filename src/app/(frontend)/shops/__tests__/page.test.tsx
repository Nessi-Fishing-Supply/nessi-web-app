/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import type { ShopDirectoryEntry } from '@/features/shops/services/shop-server';

const server = vi.hoisted(() => ({
  user: null as { id: string } | null,
  directory: [] as unknown[],
  read: vi.fn(),
  clients: [] as unknown[],
}));

vi.mock('@/features/auth/services/server-user', () => ({
  getServerUser: async () => server.user,
}));
vi.mock('@/features/shops/services/shop-server', () => ({
  getShopDirectoryServer: async (viewerId: string | null) => {
    server.read(viewerId);
    return server.directory;
  },
}));
vi.mock('@/libs/query-client-server', async () => {
  const { QueryClient: Client } = await import('@tanstack/react-query');
  return {
    makeServerQueryClient: () => {
      const client = new Client();
      server.clients.push(client);
      return client;
    },
  };
});
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/shops',
}));
vi.mock('@/features/follows', () => ({
  FollowButton: ({ targetName }: { targetName: string }) => (
    <button type="button">Follow {targetName}</button>
  ),
}));

import ShopsPage, { generateMetadata } from '../page';

type SearchParams = Record<string, string | string[] | undefined>;

const props = (params: SearchParams = {}) => ({ searchParams: Promise.resolve(params) });

function entry(name: string, overrides: Partial<ShopDirectoryEntry> = {}): ShopDirectoryEntry {
  const slug = name.toLowerCase().replace(/\s+/g, '-');
  return {
    id: `id-${slug}`,
    slug,
    shopName: name,
    tagline: null,
    avatarUrl: null,
    bannerUrl: `https://example.test/${slug}.webp`,
    isVerified: true,
    shipsFrom: null,
    facts: [],
    mosaic: [],
    thumbnails: [],
    categories: ['reels'],
    listingCount: 4,
    sales: 10,
    followers: 7,
    rating: null,
    reviews: 0,
    createdAt: '2026-01-01T00:00:00Z',
    viewerFollows: null,
    ...overrides,
  };
}

const DIRECTORY = [
  entry('Low Sales', { sales: 5, rating: 4.9, reviews: 3, followers: 12 }),
  entry('High Sales', { sales: 500, rating: 4.1, reviews: 8, isVerified: false, followers: 80 }),
  entry('Mid Sales', { sales: 50, rating: 4.5, reviews: 2, followers: 31 }),
];

function renderPage(page: ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>);
}

const cardNames = () =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

/** What the page handed to the browser's query cache. */
const seeded = (key: unknown[]) =>
  (server.clients[server.clients.length - 1] as QueryClient).getQueryData(key);

afterEach(() => {
  cleanup();
  server.user = null;
  server.directory = [];
  server.read.mockClear();
  server.clients.length = 0;
});

describe('ShopsPage', () => {
  it('renders one page heading and every shop, most sales first', async () => {
    server.directory = DIRECTORY;
    renderPage(await ShopsPage(props()));
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Shops on Nessi');
    expect(cardNames()).toEqual(['High Sales', 'Mid Sales', 'Low Sales']);
    expect(screen.queryByRole('main')).not.toBeInTheDocument();
  });

  it('sorts and filters from the URL', async () => {
    server.directory = DIRECTORY;
    renderPage(await ShopsPage(props({ sort: 'rating', only: 'verified' })));
    expect(cardNames()).toEqual(['Low Sales', 'Mid Sales']);
    expect(screen.getByRole('status')).toHaveTextContent('2 of 3 shops');
  });

  it('shows the plain directory for parameters it does not recognize', async () => {
    server.directory = DIRECTORY;
    renderPage(
      await ShopsPage(props({ sort: 'cheapest', only: 'yes', sells: 'boats', page: '-4' })),
    );
    expect(cardNames()).toEqual(['High Sales', 'Mid Sales', 'Low Sales']);
    expect(screen.getByRole('status')).toHaveTextContent('3 shops');
  });

  it('holds a page past the end on the last page instead of showing nothing', async () => {
    server.directory = DIRECTORY;
    renderPage(await ShopsPage(props({ page: '40' })));
    expect(cardNames()).toHaveLength(3);
  });

  it('says so when no shop is open', async () => {
    renderPage(await ShopsPage(props()));
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'No Shops Open Yet' })).toBeInTheDocument();
  });

  describe('follow state', () => {
    it('reads the directory for a guest, and hands each card its follower count', async () => {
      server.directory = DIRECTORY;
      renderPage(await ShopsPage(props()));
      expect(server.read).toHaveBeenCalledWith(null);
      expect(seeded(['follows', 'count', 'shop', 'id-high-sales'])).toEqual({ count: 80 });
      // A guest follows nothing, and nothing claims they do.
      expect(seeded(['follows', 'status', 'shop', 'id-high-sales'])).toBeUndefined();
    });

    it('reads the directory as the signed-in member, and hands each card their follow state', async () => {
      server.user = { id: 'member-1' };
      server.directory = [
        entry('Followed', { viewerFollows: true, sales: 2 }),
        entry('Not Followed', { viewerFollows: false, sales: 1 }),
      ];
      renderPage(await ShopsPage(props()));
      expect(server.read).toHaveBeenCalledWith('member-1');
      expect(seeded(['follows', 'status', 'shop', 'id-followed'])).toEqual({ is_following: true });
      expect(seeded(['follows', 'status', 'shop', 'id-not-followed'])).toEqual({
        is_following: false,
      });
    });

    it('hands over nothing for a shop that is not on this page', async () => {
      server.directory = DIRECTORY;
      renderPage(await ShopsPage(props({ only: 'verified' })));
      expect(seeded(['follows', 'count', 'shop', 'id-high-sales'])).toBeUndefined();
      expect(seeded(['follows', 'count', 'shop', 'id-mid-sales'])).toEqual({ count: 31 });
    });
  });
});

describe('generateMetadata', () => {
  it('titles the page and lets the plain directory be indexed', async () => {
    const metadata = await generateMetadata(props());
    expect(metadata.title).toBe('Shops');
    expect(metadata.description).toMatch(/tackle shops/);
    expect(metadata.robots).toBeUndefined();
  });

  it.each([
    ['a sort', { sort: 'rating' }],
    ['a filter', { only: 'verified' }],
    ['a category', { sells: 'rods' }],
    ['a later page', { page: '2' }],
  ])('keeps %s out of the index but followed', async (_label, params) => {
    const metadata = await generateMetadata(props(params));
    expect(metadata.robots).toEqual({ index: false, follow: true });
  });

  it('treats parameters it does not recognize as the plain directory', async () => {
    const metadata = await generateMetadata(props({ sort: 'cheapest', page: 'x', utm: 'mail' }));
    expect(metadata.robots).toBeUndefined();
  });
});
