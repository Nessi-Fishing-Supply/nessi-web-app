import { LISTING_CATEGORIES } from '@/features/listings/constants/category';

/**
 * In-shop sort and category filter, carried in the URL (`?sort=price_asc&category=reels,lures`)
 * so a filtered shop view can be shared and survives a reload.
 *
 * Applied in memory on the server: a shop's active listings are already fetched whole for the
 * page, and a shop is tens of listings, not thousands.
 */

/** The sort values `SortSelect` offers, minus relevance (there is no query to be relevant to). */
export const SHOP_SORTS = ['newest', 'price_asc', 'price_desc', 'watched'] as const;
export type ShopSort = (typeof SHOP_SORTS)[number];

export type ShopListingQuery = { sort: ShopSort; categories: string[] };

type Sortable = {
  category: string;
  price_cents: number;
  created_at: string;
  published_at: string | null;
  watcher_count: number;
};

type RawParams = Record<string, string | string[] | undefined>;

const CATALOG_ORDER: string[] = LISTING_CATEGORIES.map((c) => c.value);

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** The categories this shop actually stocks, each once, in the marketplace's catalog order. */
export function getStockedCategories(listings: Pick<Sortable, 'category'>[]): string[] {
  const present = new Set(listings.map((l) => l.category));
  return CATALOG_ORDER.filter((c) => present.has(c));
}

export function parseShopListingQuery(params: RawParams, stocked: string[]): ShopListingQuery {
  const rawSort = first(params.sort);
  const sort = (SHOP_SORTS as readonly string[]).includes(rawSort ?? '')
    ? (rawSort as ShopSort)
    : 'newest';

  const categories = (first(params.category) ?? '')
    .split(',')
    .map((c) => c.trim())
    .filter((c, i, all) => c && stocked.includes(c) && all.indexOf(c) === i);

  return { sort, categories };
}

const listedAt = (l: Sortable) => Date.parse(l.published_at ?? l.created_at);

export function applyShopListingQuery<T extends Sortable>(
  listings: T[],
  { sort, categories }: ShopListingQuery,
): T[] {
  const filtered = categories.length
    ? listings.filter((l) => categories.includes(l.category))
    : [...listings];

  const byNewest = (a: T, b: T) => listedAt(b) - listedAt(a);

  switch (sort) {
    case 'price_asc':
      return filtered.sort((a, b) => a.price_cents - b.price_cents || byNewest(a, b));
    case 'price_desc':
      return filtered.sort((a, b) => b.price_cents - a.price_cents || byNewest(a, b));
    case 'watched':
      return filtered.sort((a, b) => b.watcher_count - a.watcher_count || byNewest(a, b));
    default:
      return filtered.sort(byNewest);
  }
}

/** The query string for a state, with defaults left out so the plain shop URL stays canonical. */
export function serializeShopListingQuery({ sort, categories }: ShopListingQuery): string {
  const params = new URLSearchParams();
  if (sort !== 'newest') params.set('sort', sort);
  if (categories.length) params.set('category', categories.join(','));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}
