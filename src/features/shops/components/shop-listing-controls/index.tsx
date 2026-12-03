'use client';

import { countLabel } from '@/features/shared/utils/format';
import { useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import PillSelector from '@/components/controls/pill-selector';
import SortSelect from '@/features/listings/components/sort-select';
import {
  serializeShopListingQuery,
  SHOP_SORTS,
  type ShopListingQuery,
  type ShopSort,
} from '@/features/shops/utils/shop-listing-query';
import styles from './shop-listing-controls.module.scss';

/** The "All" chip's value. Not a category, so it can never reach the URL. */
const ALL = '__all__';

interface ShopListingControlsProps {
  /** The categories this shop stocks, as chip options. Fewer than two renders no chips. */
  categories: { value: string; label: string }[];
  query: ShopListingQuery;
  shown: number;
  total: number;
}

/**
 * Sort and category chips within one shop. State lives in the URL and the page re-renders on the
 * server with the filtered list, so the view is shareable and the grid never disagrees with it.
 */
export default function ShopListingControls({
  categories,
  query,
  shown,
  total,
}: ShopListingControlsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const navigate = (next: ShopListingQuery) => {
    startTransition(() => {
      router.replace(`${pathname}${serializeShopListingQuery(next)}`, { scroll: false });
    });
  };

  const filtered = query.categories.length > 0;

  return (
    <div className={styles.controls} aria-busy={isPending}>
      {categories.length > 1 && (
        /* "All" leads the chips and is pressed while no category narrows the shop: tapping it
           clears the filter, and tapping a category from it selects just that category. */
        <PillSelector
          label="Filter this shop by category"
          options={[{ value: ALL, label: 'All' }, ...categories]}
          selected={filtered ? query.categories : [ALL]}
          onChange={(selected) => {
            const tappedAll = filtered && selected.includes(ALL);
            navigate({
              ...query,
              categories: tappedAll ? [] : selected.filter((value) => value !== ALL),
            });
          }}
        />
      )}
      <div className={styles.bar}>
        <p className={styles.count} role="status" aria-live="polite">
          {filtered ? `${shown} of ${countLabel(total, 'listing')}` : countLabel(total, 'listing')}
          {filtered && (
            <button
              type="button"
              className={styles.clear}
              onClick={() => navigate({ ...query, categories: [] })}
            >
              Show all
            </button>
          )}
        </p>
        <SortSelect
          value={query.sort}
          onChange={(value) => {
            if ((SHOP_SORTS as readonly string[]).includes(value)) {
              navigate({ ...query, sort: value as ShopSort });
            }
          }}
        />
      </div>
    </div>
  );
}
