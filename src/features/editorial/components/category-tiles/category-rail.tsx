import IntentLink from '@/components/navigation/intent-link';
import CategoryArt from '@/features/editorial/components/category-art';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import styles from './category-rail.module.scss';

interface CategoryRailProps {
  /** Category values with active stock, most stock first (`getCategoriesWithStock`). */
  categories: string[];
}

/**
 * Home's "Shop by Category": one row of small square plates, each a category's drawing
 * (`CategoryArt`), with the name set under it.
 *
 * A way in to browse, not a chapter of the page, so it is one compact row: every stocked category
 * at one size and on one ground. A phone and a tablet scroll it sideways; from lg the whole row is
 * in view. No data fetching, no `'use client'` and no image request: these are links around inline
 * drawings.
 */
export default function CategoryRail({ categories }: CategoryRailProps) {
  const stocked = categories.flatMap(
    (value) => LISTING_CATEGORIES.find((category) => category.value === value) ?? [],
  );
  if (stocked.length === 0) return null;

  return (
    <ul className={styles.rail}>
      {stocked.map(({ value, label }) => (
        <li key={value} className={styles.item}>
          <IntentLink href={`/category/${value}`} className={styles.tile}>
            <span className={styles.frame}>
              <CategoryArt category={value} />
            </span>
            <span className={styles.label}>{label}</span>
          </IntentLink>
        </li>
      ))}
    </ul>
  );
}
