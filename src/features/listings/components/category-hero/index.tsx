import Image from 'next/image';
import Container from '@/components/layout/container';
import type { CategoryConfig } from '@/features/listings/config/categories';
import styles from './category-hero.module.scss';

interface CategoryHeroProps {
  category: CategoryConfig;
}

/**
 * The plate at the top of a category page.
 *
 * A server component, and the page's `<h1>`. It carries the same photographic language as the
 * front door's category tiles — someone who taps "Flies" on Home should land on the picture they
 * tapped, not on a bare heading over a grid.
 *
 * Four of the ten categories have no photograph, and they get a forest plate rather than a stock
 * image standing in. A picture that is nearly right is worse than none: the front door already
 * shipped a "flies" tile showing wall decor, and it was the owner who caught it.
 */
export default function CategoryHero({ category }: CategoryHeroProps) {
  const { image, label, tagline } = category;

  return (
    <section className={styles.hero} data-photo={image ? 'true' : 'false'}>
      {image ? (
        <>
          <Image
            src={image}
            alt=""
            fill
            preload
            fetchPriority="high"
            sizes="100vw"
            className={styles.photo}
            data-lcp="category-hero"
            style={{ objectFit: 'cover' }}
          />
          {/* Plateau then fade, never `to top`. The copy sits well above the base edge, which is
              where a to-top gradient is the only place it reaches full strength — the structural
              mistake that left ten overlays legible only because the fixtures happened to be dark. */}
          <div className={styles.scrim} aria-hidden="true" />
        </>
      ) : null}

      <Container className={styles.inner}>
        <p className={styles.eyebrow}>Category</p>
        <h1 className={styles.title}>{label}</h1>
        <p className={styles.tagline}>{tagline}</p>
      </Container>
    </section>
  );
}
