import Photo from '@/components/media/photo';
import IntentLink from '@/components/navigation/intent-link';
import styles from './category-tiles.module.scss';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';

/**
 * Categories that have a photograph in `public/categories/` (480x480 JPEG; sources and credits in
 * `public/categories/CREDITS.md`). A category without one still gets a tile (an icon on a forest
 * ground) because "has stock" is what earns a place here, not "has a photo shoot". Add a file and
 * an entry and the tile upgrades itself.
 */
const PHOTOS: Record<string, string> = {
  rods: '/categories/rods.jpg',
  reels: '/categories/reels.jpg',
  lures: '/categories/lures.jpg',
  flies: '/categories/flies.jpg',
  tackle: '/categories/tackle.jpg',
  apparel: '/categories/apparel.jpg',
  line: '/categories/line.jpg',
  electronics: '/categories/electronics.jpg',
  watercraft: '/categories/watercraft.jpg',
  other: '/categories/other.jpg',
};

/** What renders when the caller does not say: the six Browse has always shown. */
const DEFAULT_CATEGORIES = ['rods', 'reels', 'lures', 'flies', 'tackle', 'apparel'];

interface CategoryTilesProps {
  /**
   * The category values to show, in `LISTING_CATEGORIES` order. Home passes every category with
   * active stock (`CategoryTilesSection`); a caller that passes nothing gets the six core gear
   * categories, which is what Browse has always shown.
   */
  categories?: string[];
  /**
   * One short row from md up instead of the wrapping grid, so Browse's results stay near the top
   * of the screen. On a phone it is the same scrolling row either way; Home keeps the larger tiles.
   */
  compact?: boolean;
}

/**
 * Category tiles.
 *
 * On a phone the row scrolls, and the next tile always peeks past the edge (the column width is
 * 2.5 tiles, never a whole number) so the scroll is visible without a label saying so. From md the
 * tiles lay out as a grid and nothing scrolls.
 *
 * No data fetching and no `'use client'`, so it renders on either side: these are links, and links
 * need no JavaScript.
 */
export default function CategoryTiles({ categories, compact = false }: CategoryTilesProps) {
  const shown = new Set(categories ?? DEFAULT_CATEGORIES);
  const tiles = LISTING_CATEGORIES.filter((c) => shown.has(c.value));
  if (tiles.length === 0) return null;

  return (
    <ul
      className={styles.row}
      data-dense={tiles.length > 6 ? 'true' : undefined}
      data-compact={compact ? 'true' : undefined}
    >
      {tiles.map((tile) => {
        const photo = PHOTOS[tile.value];
        const Icon = tile.icon;
        return (
          <li key={tile.value} className={styles.item}>
            <IntentLink
              href={`/category/${tile.value}`}
              className={`${styles.tile}${photo ? '' : ` ${styles.plain}`}`}
            >
              {photo ? (
                <>
                  <Photo
                    src={photo}
                    alt=""
                    fill
                    sizes="(max-width: 767px) calc(40vw - 22px), 190px"
                    className={styles.photo}
                    style={{ objectFit: 'cover' }}
                  />
                  {/* Plateau then fade — the label sits off the base, so a plain `to top` gradient
                      would be at full strength only below it. */}
                  <span className={styles.scrim} aria-hidden="true" />
                </>
              ) : (
                <Icon className={styles.icon} aria-hidden="true" />
              )}
              <span className={styles.label}>{tile.label}</span>
            </IntentLink>
          </li>
        );
      })}
    </ul>
  );
}
