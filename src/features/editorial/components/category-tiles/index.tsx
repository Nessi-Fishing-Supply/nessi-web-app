import type { CSSProperties } from 'react';
import IntentLink from '@/components/navigation/intent-link';
import CategoryArt from '@/features/editorial/components/category-art';
import styles from './category-tiles.module.scss';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';

/** What renders when the caller does not say: the six Browse has always shown. */
const DEFAULT_CATEGORIES = ['rods', 'reels', 'lures', 'flies', 'tackle', 'apparel'];

/**
 * The compact row's column counts from lg, where every tile is in view and nothing scrolls.
 * At lg up to seven tiles share one row; eight to ten make two even rows, because a tenth of
 * that column is too narrow for a label. From xl they are always one row. Both counts have a
 * floor, so two or three categories keep a tile's scale and do not stretch across the column.
 */
function compactColumns(count: number) {
  const rows = count > 7 ? 2 : 1;
  return {
    rows,
    lg: rows === 2 ? Math.ceil(count / 2) : Math.max(count, 5),
    xl: Math.max(count, 8),
  };
}

interface CategoryTilesProps {
  /**
   * The category values to show; they render in `LISTING_CATEGORIES` order whatever order they
   * arrive in. Browse passes every category with active stock; a caller that passes nothing gets
   * the six core gear categories.
   */
  categories?: string[];
  /**
   * Browse's short row instead of the wrapping grid, so its results stay near the top of the
   * screen: shorter tiles, a scrolling row on a phone and a tablet, every tile in view from lg.
   */
  compact?: boolean;
}

/**
 * Category tiles: the row of drawn tiles on Browse. Each is one link on the well's ground: the
 * category's drawing (`CategoryArt`) with its name in ink under it. Home's "Shop by Category" is
 * `CategoryRail` (./category-rail), the same drawings in square plates.
 *
 * On a phone the row scrolls, and the next tile always peeks past the edge (the column width is
 * 2.5 tiles, never a whole number) so the scroll is visible without a label saying so. From md the
 * tiles lay out as a grid and nothing scrolls. The compact row scrolls the same way up to lg (5.5
 * tiles on a tablet) and from there fits whole tiles to the column, never part of one; where it
 * makes two short rows the name sits beside the drawing.
 *
 * No data fetching, no `'use client'` and no image request, so it renders on either side: these
 * are links around inline drawings.
 */
export default function CategoryTiles({ categories, compact = false }: CategoryTilesProps) {
  const shown = new Set(categories ?? DEFAULT_CATEGORIES);
  const tiles = LISTING_CATEGORIES.filter((c) => shown.has(c.value));
  if (tiles.length === 0) return null;
  const columns = compact ? compactColumns(tiles.length) : undefined;

  return (
    <ul
      className={styles.row}
      data-dense={tiles.length > 6 ? 'true' : undefined}
      data-compact={compact ? 'true' : undefined}
      data-rows={columns?.rows === 2 ? '2' : undefined}
      style={columns && ({ '--tiles-lg': columns.lg, '--tiles': columns.xl } as CSSProperties)}
    >
      {tiles.map((tile) => (
        <li key={tile.value} className={styles.item}>
          <IntentLink href={`/category/${tile.value}`} className={styles.tile}>
            <span className={styles.art}>
              <CategoryArt category={tile.value} />
            </span>
            <span className={styles.label}>{tile.label}</span>
          </IntentLink>
        </li>
      ))}
    </ul>
  );
}
