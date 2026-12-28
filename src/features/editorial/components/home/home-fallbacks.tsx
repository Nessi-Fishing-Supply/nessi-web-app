import Skeleton, { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import Container from '@/components/layout/container';
import ListingSkeleton from '@/features/listings/components/listing-skeleton';
import { HOME_LISTING_LIMIT } from '@/features/editorial/services/home-data';
import listingStyles from './listings-section.module.scss';
import tileStyles from '@/features/editorial/components/category-tiles/category-rail.module.scss';
import styles from './home-fallbacks.module.scss';

/**
 * What Home shows while a section's data is on its way: each section in its own shape and at its
 * own size, built from that section's stylesheet, so nothing below it moves when it arrives. They
 * were single gray slabs at a guessed height, and "Just Listed" pushed the page down by most of a
 * screen when it landed.
 */

/** A section heading's line box with a bone in it. */
function HeadingBone() {
  return (
    <div className={styles.head}>
      <Skeleton height="spacing-600" width="dimension-2xs" radius="sm" />
    </div>
  );
}

/**
 * The hero: the dark ground its photograph fades in from, at the hero's height. Still, and not a
 * bone: white type sits on the photo, so the placeholder is the plate, not a gray slab.
 */
export function HeroFallback() {
  return <div className={styles.heroPlate} aria-hidden="true" />;
}

/** How many tiles the row shows before it runs off a phone or fills the desktop column. */
const TILE_BONES = 8;

/** "Shop by Category": the heading and a row of the tiles' own frames. */
export function CategoryTilesFallback() {
  return (
    <Container>
      <SkeletonGroup label="Loading categories">
        <HeadingBone />
        <ul className={tileStyles.rail}>
          {Array.from({ length: TILE_BONES }, (_, index) => (
            <li key={index} className={tileStyles.item}>
              <span className={tileStyles.tile}>
                <span className={tileStyles.frame} />
                <SkeletonText width="60%" />
              </span>
            </li>
          ))}
        </ul>
      </SkeletonGroup>
    </Container>
  );
}

/** "Just Listed": the heading and the section's own grid, a card's shape in every cell. */
export function ListingsSectionFallback() {
  return (
    <Container>
      <SkeletonGroup label="Loading the newest listings">
        <HeadingBone />
        <ul className={listingStyles.grid}>
          {Array.from({ length: HOME_LISTING_LIMIT }, (_, index) => (
            <li key={index} className={listingStyles.item}>
              <ListingSkeleton count={1} />
            </li>
          ))}
        </ul>
      </SkeletonGroup>
    </Container>
  );
}
