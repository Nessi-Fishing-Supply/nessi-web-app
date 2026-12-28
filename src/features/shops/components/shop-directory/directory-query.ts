import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import type { ShopCardData } from '@/features/shops/components/shop-card/shop-card-data';

/**
 * The shops directory's sort, filters and page, carried in the URL
 * (`/shops?sort=rating&only=verified&sells=rods,reels&page=2`) so a view can be shared and survives
 * a reload. Every parameter is validated here, on the server: a value that is not one of ours is
 * dropped, never passed on.
 *
 * The Verified filter is `only=verified`, not `verified=…`: the shell's `AuthQueryListener` owns
 * a `verified` parameter (the email-confirmed toast) and strips it from any URL it appears on.
 *
 * Applied in memory. The directory reads every active shop once (two queries, see
 * `getShopDirectoryServer`), and a marketplace has hundreds of shops, not tens of thousands. When
 * that stops being true the sort and the page move into SQL and this file keeps only the parsing.
 */

export const DIRECTORY_SORTS = ['sales', 'rating', 'followers', 'newest', 'items'] as const;
export type DirectorySort = (typeof DIRECTORY_SORTS)[number];

export const DIRECTORY_SORT_LABELS: Record<DirectorySort, string> = {
  sales: 'Most Sales',
  rating: 'Highest Rated',
  followers: 'Most Followers',
  newest: 'Newest',
  items: 'Most Gear for Sale',
};

/** The default sort, and so the one the plain `/shops` URL shows. */
export const DEFAULT_DIRECTORY_SORT: DirectorySort = 'sales';

/** Shops on a page. Eight rows of three on a desktop. */
export const DIRECTORY_PAGE_SIZE = 24;

/**
 * The "What they sell" chips appear once the directory is longer than two desktop rows. Below
 * that every shop is on screen at once, and a row of ten chips over four cards is more filter
 * than list. The `sells` parameter itself works at any size.
 */
export const SELLS_FILTER_MIN_SHOPS = 7;

export type ShopDirectoryQuery = {
  sort: DirectorySort;
  verified: boolean;
  /** Categories; a shop matches when it sells any of them. */
  sells: string[];
  page: number;
};

export type ShopDirectoryView<T> = {
  /** The shops on this page. */
  shops: T[];
  /** How many shops match the filters, across every page. */
  matching: number;
  /** The page shown: the requested one, held inside the range that exists. */
  page: number;
  pageCount: number;
};

type RawParams = Record<string, string | string[] | undefined>;

type Sortable = Pick<
  ShopCardData,
  | 'shopName'
  | 'isVerified'
  | 'categories'
  | 'listingCount'
  | 'sales'
  | 'followers'
  | 'rating'
  | 'reviews'
  | 'createdAt'
>;

const CATALOG_ORDER: string[] = LISTING_CATEGORIES.map((c) => c.value);

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseShopDirectoryQuery(params: RawParams): ShopDirectoryQuery {
  const rawSort = first(params.sort) ?? '';
  const sort = (DIRECTORY_SORTS as readonly string[]).includes(rawSort)
    ? (rawSort as DirectorySort)
    : DEFAULT_DIRECTORY_SORT;

  // A real category, each once, in the catalog's order. One nobody stocks today is still a
  // valid question ("who sells watercraft?") and gets the empty state, not a silent "all shops".
  const asked = new Set((first(params.sells) ?? '').split(',').map((c) => c.trim()));
  const sells = CATALOG_ORDER.filter((c) => asked.has(c));

  const rawPage = first(params.page) ?? '';
  const page = /^[1-9]\d{0,5}$/.test(rawPage) ? Number(rawPage) : 1;

  return { sort, verified: first(params.only) === 'verified', sells, page };
}

/** The categories the directory's shops stock, each once, in the catalog's order. */
export function getDirectoryCategories(shops: Pick<ShopCardData, 'categories'>[]): string[] {
  const present = new Set(shops.flatMap((shop) => shop.categories));
  return CATALOG_ORDER.filter((c) => present.has(c));
}

export function isFiltered(query: ShopDirectoryQuery): boolean {
  return query.verified || query.sells.length > 0;
}

const COMPARE: Record<DirectorySort, (a: Sortable, b: Sortable) => number> = {
  sales: (a, b) => b.sales - a.sales,
  // Rated shops first, best average first, the larger body of reviews breaking a tie. A shop
  // with no reviews has no rating to rank and goes after every shop that has one.
  rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.reviews - a.reviews,
  followers: (a, b) => b.followers - a.followers,
  newest: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  items: (a, b) => b.listingCount - a.listingCount,
};

/** Filters, sorts and pages the directory. Ties fall back to sales, then the shop's name. */
export function applyShopDirectoryQuery<T extends Sortable>(
  shops: T[],
  query: ShopDirectoryQuery,
  pageSize = DIRECTORY_PAGE_SIZE,
): ShopDirectoryView<T> {
  const compare = COMPARE[query.sort];
  const matches = shops
    .filter((shop) => !query.verified || shop.isVerified)
    .filter(
      (shop) => query.sells.length === 0 || query.sells.some((c) => shop.categories.includes(c)),
    )
    .sort(
      (a, b) => compare(a, b) || COMPARE.sales(a, b) || a.shopName.localeCompare(b.shopName, 'en'),
    );

  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.min(query.page, pageCount);

  return {
    shops: matches.slice((page - 1) * pageSize, page * pageSize),
    matching: matches.length,
    page,
    pageCount,
  };
}

/** The query string for a state, defaults left out so the plain `/shops` URL stays canonical. */
export function serializeShopDirectoryQuery({
  sort,
  verified,
  sells,
  page,
}: ShopDirectoryQuery): string {
  const params = new URLSearchParams();
  if (sort !== DEFAULT_DIRECTORY_SORT) params.set('sort', sort);
  if (verified) params.set('only', 'verified');
  if (sells.length) params.set('sells', sells.join(','));
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}
