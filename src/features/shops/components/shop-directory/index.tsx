import Button from '@/components/controls/button';
import Container from '@/components/layout/container';
import EmptyState from '@/components/layout/empty-state';
import { ShopDoodle } from '@/components/media/doodle/shop';
import { getCategoryLabel } from '@/features/listings/constants/category';
import type { ListingCategory } from '@/features/listings/types/listing';
import ShopCard from '@/features/shops/components/shop-card';
import type { ShopCardData } from '@/features/shops/components/shop-card/shop-card-data';
import DirectoryControls from './directory-controls';
import {
  SELLS_FILTER_MIN_SHOPS,
  serializeShopDirectoryQuery,
  type ShopDirectoryQuery,
  type ShopDirectoryView,
} from './directory-query';
import styles from './shop-directory.module.scss';

interface ShopDirectoryProps {
  /** The page of shops to show, with the count and page range it sits in. */
  view: ShopDirectoryView<ShopCardData>;
  query: ShopDirectoryQuery;
  /** How many shops the directory holds with no filter. */
  total: number;
  /** The categories the directory's shops stock, for the "What they sell" chips. */
  stocked: string[];
  /** Where the page links go: the route this directory is rendered on. */
  basePath?: string;
  /**
   * The first card's lead photograph is the route's LCP image and preloads. Off anywhere the
   * directory is not the top of its page.
   */
  preloadFirst?: boolean;
  /** The cards' and the empty state's heading level: 2 under the page's `<h1>` (the default). */
  headingLevel?: 2 | 3;
}

/**
 * The shops directory under its header: the toolbar, the grid of shop cards, and the pager.
 *
 * One column on a phone, two from md, three from lg and four from xxl, on the page column: the
 * cards grow with it to 437px at 1440, then a fourth joins the row.
 *
 * A server component. Sort, filters and page are in the URL (`directory-query.ts`), so every
 * state of the list is a link, the pager included.
 */
export default function ShopDirectory({
  view,
  query,
  total,
  stocked,
  basePath = '/shops',
  preloadFirst = true,
  headingLevel = 2,
}: ShopDirectoryProps) {
  const hrefFor = (next: Partial<ShopDirectoryQuery>) =>
    `${basePath}${serializeShopDirectoryQuery({ ...query, ...next })}`;

  // A category someone arrived asking for stays a chip even when no shop stocks it today, so
  // the pressed state is visible and can be released.
  const chips =
    total >= SELLS_FILTER_MIN_SHOPS || query.sells.length > 0
      ? [...new Set([...stocked, ...query.sells])].map((value) => ({
          value,
          label: getCategoryLabel(value as ListingCategory),
        }))
      : [];

  if (total === 0) {
    return (
      <Container className={styles.directory}>
        <EmptyState
          icon={<ShopDoodle />}
          headingLevel={headingLevel}
          message="No Shops Open Yet"
          description="Shops appear here as sellers open them. Until then, every seller’s gear is in Browse."
          ctaLabel="Browse Gear"
          ctaHref="/search"
        />
      </Container>
    );
  }

  return (
    <Container className={styles.directory}>
      <DirectoryControls query={query} matching={view.matching} total={total} categories={chips} />

      {view.shops.length > 0 ? (
        <ul className={styles.grid}>
          {view.shops.map((shop, index) => (
            <li key={shop.id} className={styles.item}>
              <ShopCard
                shop={shop}
                preload={preloadFirst && index === 0}
                headingLevel={headingLevel}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<ShopDoodle />}
          headingLevel={headingLevel}
          message="No Shops Match"
          description="No shop fits every filter you have on. Loosen one, or see every shop on Nessi."
          ctaLabel="Clear Filters"
          ctaHref={hrefFor({ verified: false, sells: [], page: 1 })}
        />
      )}

      {view.pageCount > 1 && (
        <nav className={styles.pager} aria-label="Shop Pages">
          {view.page > 1 ? (
            <Button href={hrefFor({ page: view.page - 1 })} variant="ghost" rel="prev">
              Previous
            </Button>
          ) : (
            <span />
          )}
          <p className={styles.pagerStatus}>
            Page {view.page} of {view.pageCount}
          </p>
          {view.page < view.pageCount ? (
            <Button href={hrefFor({ page: view.page + 1 })} variant="ghost" rel="next">
              Next
            </Button>
          ) : (
            <span />
          )}
        </nav>
      )}
    </Container>
  );
}
