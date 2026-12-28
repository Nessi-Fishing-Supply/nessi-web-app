/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ShopCardData } from '@/features/shops/components/shop-card/shop-card-data';
import ShopDirectory from '..';
import DirectoryHeader, { getDirectoryFacts } from '../directory-header';
import {
  applyShopDirectoryQuery,
  getDirectoryCategories,
  type ShopDirectoryQuery,
} from '../directory-query';

const nav = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: nav.replace }),
  usePathname: () => '/shops',
}));
vi.mock('@/features/follows', () => ({
  FollowButton: ({ targetName }: { targetName: string }) => (
    <button type="button">Follow {targetName}</button>
  ),
}));

const ALL: ShopDirectoryQuery = { sort: 'sales', verified: false, sells: [], page: 1 };

function shop(index: number, overrides: Partial<ShopCardData> = {}): ShopCardData {
  return {
    id: `shop-${index}`,
    slug: `shop-${index}`,
    shopName: `Shop ${index}`,
    tagline: null,
    avatarUrl: null,
    bannerUrl: `https://example.test/banner-${index}.webp`,
    isVerified: index % 2 === 1,
    shipsFrom: null,
    facts: [],
    mosaic: [],
    thumbnails: [],
    categories: index % 2 === 1 ? ['rods'] : ['reels'],
    listingCount: 3,
    sales: 100 - index,
    followers: 0,
    rating: null,
    reviews: 0,
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

const shops = (count: number) => Array.from({ length: count }, (_, index) => shop(index + 1));

function renderDirectory(
  directory: ShopCardData[],
  query: ShopDirectoryQuery = ALL,
  props: { pageSize?: number; preloadFirst?: boolean } = {},
) {
  const view = applyShopDirectoryQuery(directory, query, props.pageSize);
  return render(
    <ShopDirectory
      view={view}
      query={{ ...query, page: view.page }}
      total={directory.length}
      stocked={getDirectoryCategories(directory)}
      preloadFirst={props.preloadFirst}
    />,
  );
}

const cardNames = () =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

afterEach(() => {
  cleanup();
  nav.replace.mockClear();
});

describe('ShopDirectory', () => {
  it('lists every shop as a card that opens its storefront', () => {
    renderDirectory(shops(4));
    expect(cardNames()).toEqual(['Shop 1', 'Shop 2', 'Shop 3', 'Shop 4']);
    expect(screen.getByRole('link', { name: 'Shop 3' })).toHaveAttribute('href', '/shop/shop-3');
    expect(screen.getByRole('status')).toHaveTextContent('4 shops');
  });

  it('counts one shop in the singular', () => {
    renderDirectory(shops(1));
    expect(screen.getByRole('status')).toHaveTextContent('1 shop');
  });

  it('gives the first card, and only the first, the page’s priority image', () => {
    const { container } = renderDirectory(shops(4));
    const marked = container.querySelectorAll('[data-lcp]');
    expect(marked).toHaveLength(1);
    expect(marked[0].closest('[data-shop]')).toHaveAttribute('data-shop', 'shop-1');
  });

  it('gives no card a priority image where the directory is not the top of its page', () => {
    const { container } = renderDirectory(shops(4), ALL, { preloadFirst: false });
    expect(container.querySelectorAll('[data-lcp]')).toHaveLength(0);
  });

  describe('empty states', () => {
    it('says no shops are open, and offers Browse, when the directory is empty', () => {
      renderDirectory([]);
      expect(screen.getByRole('heading', { name: 'No Shops Open Yet' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Browse Gear' })).toHaveAttribute('href', '/search');
      // No toolbar over a list that does not exist.
      expect(screen.queryByRole('switch')).not.toBeInTheDocument();
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    });

    it('says nothing matches, and clears the filters but keeps the sort', () => {
      renderDirectory(shops(4), { ...ALL, sort: 'rating', verified: true, sells: ['reels'] });
      expect(screen.getByRole('heading', { name: 'No Shops Match' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Clear Filters' })).toHaveAttribute(
        'href',
        '/shops?sort=rating',
      );
      expect(screen.getByRole('status')).toHaveTextContent('0 of 4 shops');
      // The controls stay, so the filter that emptied the list can be switched off in place.
      expect(screen.getByRole('switch', { name: 'Verified Only' })).toBeChecked();
    });

    it('shows no empty state when shops match', () => {
      renderDirectory(shops(4), { ...ALL, verified: true });
      expect(screen.queryByRole('heading', { name: 'No Shops Match' })).not.toBeInTheDocument();
      expect(cardNames()).toEqual(['Shop 1', 'Shop 3']);
      expect(screen.getByRole('status')).toHaveTextContent('2 of 4 shops');
    });
  });

  describe('toolbar', () => {
    it('puts the Verified filter in the URL', () => {
      renderDirectory(shops(4));
      fireEvent.click(screen.getByRole('switch', { name: 'Verified Only' }));
      expect(nav.replace).toHaveBeenCalledWith('/shops?only=verified', { scroll: false });
    });

    it('puts the sort in the URL, and offers the five sorts', () => {
      renderDirectory(shops(4));
      const sort = screen.getByRole('combobox', { name: 'Sort By' });
      expect(
        within(sort)
          .getAllByRole('option')
          .map((o) => o.textContent),
      ).toEqual(['Most Sales', 'Highest Rated', 'Most Followers', 'Newest', 'Most Gear for Sale']);
      fireEvent.change(sort, { target: { value: 'newest' } });
      expect(nav.replace).toHaveBeenCalledWith('/shops?sort=newest', { scroll: false });
    });

    it('returns to the first page when a filter changes', () => {
      renderDirectory(shops(7), { ...ALL, page: 2 }, { pageSize: 3 });
      fireEvent.click(screen.getByRole('switch', { name: 'Verified Only' }));
      expect(nav.replace).toHaveBeenCalledWith('/shops?only=verified', { scroll: false });
    });

    it('clears both filters from "Show All", keeping the sort', () => {
      renderDirectory(shops(4), { ...ALL, sort: 'newest', verified: true, sells: ['rods'] });
      fireEvent.click(screen.getByRole('button', { name: 'Show All' }));
      expect(nav.replace).toHaveBeenCalledWith('/shops?sort=newest', { scroll: false });
    });

    it('offers no "Show All" when nothing is filtered', () => {
      renderDirectory(shops(4), { ...ALL, sort: 'newest' });
      expect(screen.queryByRole('button', { name: 'Show All' })).not.toBeInTheDocument();
    });
  });

  describe('"What they sell" chips', () => {
    const chips = () => screen.queryByRole('group', { name: 'Filter Shops by What They Sell' });

    it('stay away while the whole directory fits on one screen', () => {
      renderDirectory(shops(6));
      expect(chips()).not.toBeInTheDocument();
    });

    it('appear once the directory is longer, one per category the shops stock', () => {
      renderDirectory(shops(7));
      const buttons = within(chips()!).getAllByRole('button');
      expect(buttons.map((b) => b.textContent)).toEqual(['All', 'Rods', 'Reels']);
      expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');
    });

    it('appear on a short directory when a category is already chosen', () => {
      renderDirectory(shops(4), { ...ALL, sells: ['rods'] });
      expect(within(chips()!).getByRole('button', { name: 'Rods' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(within(chips()!).getByRole('button', { name: 'All' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    });

    it('keep a chosen category nobody stocks, so it can be released', () => {
      renderDirectory(shops(4), { ...ALL, sells: ['watercraft'] });
      expect(within(chips()!).getByRole('button', { name: 'Watercraft' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('put the chosen category in the URL', () => {
      renderDirectory(shops(7));
      fireEvent.click(within(chips()!).getByRole('button', { name: 'Reels' }));
      expect(nav.replace).toHaveBeenCalledWith('/shops?sells=reels', { scroll: false });
    });

    it('add a second category to the first', () => {
      renderDirectory(shops(7), { ...ALL, sells: ['rods'] });
      fireEvent.click(within(chips()!).getByRole('button', { name: 'Reels' }));
      expect(nav.replace).toHaveBeenCalledWith('/shops?sells=rods%2Creels', { scroll: false });
    });

    it('clear the categories from "All"', () => {
      renderDirectory(shops(7), { ...ALL, sells: ['rods'] });
      fireEvent.click(within(chips()!).getByRole('button', { name: 'All' }));
      expect(nav.replace).toHaveBeenCalledWith('/shops', { scroll: false });
    });
  });

  describe('pager', () => {
    const pager = () => screen.queryByRole('navigation', { name: 'Shop Pages' });

    it('is absent when every shop fits on one page', () => {
      renderDirectory(shops(4));
      expect(pager()).not.toBeInTheDocument();
    });

    it('links to the pages either side, keeping the sort and filters', () => {
      renderDirectory(shops(9), { ...ALL, sort: 'newest', page: 2 }, { pageSize: 3 });
      expect(within(pager()!).getByText('Page 2 of 3')).toBeInTheDocument();
      expect(within(pager()!).getByRole('link', { name: 'Previous' })).toHaveAttribute(
        'href',
        '/shops?sort=newest',
      );
      expect(within(pager()!).getByRole('link', { name: 'Next' })).toHaveAttribute(
        'href',
        '/shops?sort=newest&page=3',
      );
    });

    it('has no Previous on the first page and no Next on the last', () => {
      const { unmount } = renderDirectory(shops(7), ALL, { pageSize: 3 });
      expect(within(pager()!).queryByRole('link', { name: 'Previous' })).not.toBeInTheDocument();
      expect(within(pager()!).getByRole('link', { name: 'Next' })).toBeInTheDocument();
      unmount();

      renderDirectory(shops(7), { ...ALL, page: 3 }, { pageSize: 3 });
      expect(within(pager()!).queryByRole('link', { name: 'Next' })).not.toBeInTheDocument();
      expect(cardNames()).toEqual(['Shop 7']);
    });
  });
});

describe('DirectoryHeader', () => {
  it('is the page’s one top-level heading', () => {
    render(<DirectoryHeader facts={getDirectoryFacts(shops(4))} />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Shops on Nessi');
  });

  it('counts the shops, their items and their sales', () => {
    expect(
      getDirectoryFacts([
        { listingCount: 5, sales: 1200 },
        { listingCount: 7, sales: 34 },
      ]),
    ).toEqual([
      { id: 'shops', value: '2', label: 'Shops' },
      { id: 'items', value: '12', label: 'Items' },
      { id: 'sales', value: '1,234', label: 'Sales' },
    ]);
  });

  it('uses the singular for one of anything', () => {
    expect(getDirectoryFacts([{ listingCount: 1, sales: 1 }]).map((fact) => fact.label)).toEqual([
      'Shop',
      'Item',
      'Sale',
    ]);
  });

  it('leaves out a figure with nothing to count', () => {
    expect(getDirectoryFacts([{ listingCount: 0, sales: 0 }]).map((fact) => fact.id)).toEqual([
      'shops',
    ]);
    expect(getDirectoryFacts([])).toEqual([]);
  });

  it('renders no facts list for an empty directory', () => {
    render(<DirectoryHeader facts={[]} />);
    expect(screen.queryByRole('term')).not.toBeInTheDocument();
  });
});
