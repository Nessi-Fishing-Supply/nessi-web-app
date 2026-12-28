'use client';

import { useId, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { HiChevronDown } from 'react-icons/hi';
import PillSelector from '@/components/controls/pill-selector';
import ToggleField from '@/components/controls/toggle/toggle-field';
import { countLabel, formatCount } from '@/features/shared/utils/format';
import {
  DIRECTORY_SORTS,
  DIRECTORY_SORT_LABELS,
  isFiltered,
  serializeShopDirectoryQuery,
  type DirectorySort,
  type ShopDirectoryQuery,
} from '../directory-query';
import styles from './directory-controls.module.scss';

/** The "All" chip's value. Not a category, so it can never reach the URL. */
const ALL = '__all__';

interface DirectoryControlsProps {
  query: ShopDirectoryQuery;
  /** How many shops match the filters, across every page. */
  matching: number;
  /** How many shops the directory holds with no filter. */
  total: number;
  /** "What they sell" chips. Fewer than two options renders none. */
  categories: { value: string; label: string }[];
}

/**
 * The directory's toolbar: how many shops, a Verified switch, the sort, and (once the directory
 * is long enough to need them) chips for what a shop sells. State lives in the URL and the page
 * re-renders on the server with the answer, so a view is shareable and the grid never disagrees
 * with the controls. Any change returns to the first page.
 */
export default function DirectoryControls({
  query,
  matching,
  total,
  categories,
}: DirectoryControlsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const id = useId();

  const navigate = (next: Partial<ShopDirectoryQuery>) => {
    startTransition(() => {
      const target = serializeShopDirectoryQuery({ ...query, ...next, page: 1 });
      router.replace(`${pathname}${target}`, { scroll: false });
    });
  };

  const filtered = isFiltered(query);
  const selling = query.sells.length > 0;

  return (
    <div className={styles.controls} aria-busy={isPending}>
      {categories.length > 1 && (
        /* "All" leads and is pressed while no category narrows the list: tapping it clears the
           filter, and tapping a category from it selects just that category. */
        <PillSelector
          label="Filter Shops by What They Sell"
          options={[{ value: ALL, label: 'All' }, ...categories]}
          selected={selling ? query.sells : [ALL]}
          onChange={(selected) => {
            const tappedAll = selling && selected.includes(ALL);
            navigate({ sells: tappedAll ? [] : selected.filter((value) => value !== ALL) });
          }}
        />
      )}

      <div className={styles.bar}>
        <p className={styles.count} role="status" aria-live="polite">
          {filtered
            ? `${formatCount(matching)} of ${countLabel(total, 'shop')}`
            : countLabel(total, 'shop')}
          {filtered && (
            <button
              type="button"
              className={styles.clear}
              onClick={() => navigate({ verified: false, sells: [] })}
            >
              Show All
            </button>
          )}
        </p>

        <ToggleField
          id={`${id}-verified`}
          label="Verified Only"
          checked={query.verified}
          onChange={(verified) => navigate({ verified })}
          className={styles.verified}
        />

        <div className={styles.sort}>
          <label htmlFor={`${id}-sort`} className={styles.sortLabel}>
            Sort By
          </label>
          <span className={styles.selectWrap}>
            <select
              id={`${id}-sort`}
              className={styles.select}
              value={query.sort}
              onChange={(event) => {
                const value = event.target.value;
                if ((DIRECTORY_SORTS as readonly string[]).includes(value)) {
                  navigate({ sort: value as DirectorySort });
                }
              }}
            >
              {DIRECTORY_SORTS.map((sort) => (
                <option key={sort} value={sort}>
                  {DIRECTORY_SORT_LABELS[sort]}
                </option>
              ))}
            </select>
            <HiChevronDown className={styles.chevron} aria-hidden="true" />
          </span>
        </div>
      </div>
    </div>
  );
}
