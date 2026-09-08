import Image from 'next/image';
import Link from 'next/link';
import styles from './category-tiles.module.scss';

interface CategoryTile {
  slug: string;
  label: string;
  /** Lives in `public/categories/`. */
  image: string;
}

/**
 * Six, not all ten. The front door's job is one fast way in, not a full index — browse already
 * lists every category. Each has a photograph in `public/categories/`; a category without one does
 * not belong here, which is why this list is explicit rather than derived from LISTING_CATEGORIES.
 */
const TILES: CategoryTile[] = [
  { slug: 'rods', label: 'Rods', image: '/categories/rods.jpg' },
  { slug: 'reels', label: 'Reels', image: '/categories/reels.jpg' },
  { slug: 'lures', label: 'Lures', image: '/categories/lures.jpg' },
  { slug: 'flies', label: 'Flies', image: '/categories/flies.jpg' },
  { slug: 'tackle', label: 'Tackle', image: '/categories/tackle.jpg' },
  { slug: 'apparel', label: 'Apparel', image: '/categories/apparel.jpg' },
];

/**
 * Photographic category tiles.
 *
 * These replaced a row of emoji in outlined circles. The circles were the one place on a
 * photography-led page with no photography in them, and emoji are a different visual language
 * altogether — the design system draws its own marks and never uses them.
 *
 * A server component on purpose: these are links, and links need no JavaScript. The previous row
 * was a client island only because the design-system component it wrapped took an `onSelect`
 * callback rather than an href.
 */
export default function CategoryTiles() {
  return (
    <ul className={styles.row}>
      {TILES.map((tile) => (
        <li key={tile.slug} className={styles.item}>
          <Link href={`/category/${tile.slug}`} className={styles.tile}>
            <Image
              src={tile.image}
              alt=""
              fill
              sizes="(max-width: 768px) 40vw, 200px"
              className={styles.photo}
              style={{ objectFit: 'cover' }}
            />
            {/* Plateau then fade — the label sits off the base, so a plain `to top` gradient would
                be at full strength only below it. */}
            <span className={styles.scrim} aria-hidden="true" />
            <span className={styles.label}>{tile.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
