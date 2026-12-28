import Image from 'next/image';
import Container from '@/components/layout/container';
import type { CategoryConfig } from '@/features/listings/config/categories';
import styles from './category-hero.module.scss';

/**
 * The photograph's rendered width: a 64px square on a phone, 160px (4:3) from md. The sources in
 * `public/categories/` are 480px squares, so both are sharp at 3x.
 */
const PHOTO_SIZES = '(max-width: 767px) 64px, 160px';

interface CategoryHeroProps {
  category: CategoryConfig;
}

/**
 * The header band at the top of a category page, and the page's `<h1>`.
 *
 * Its job is to name the category and get out of the way: the filters and the grid are the page,
 * and the first row of gear has to be in view on arrival. So it is a short band sized to its copy
 * (the same skeleton as the shops directory's header), with the category's photograph in a small
 * frame beside the title: the picture someone tapped on Home or Browse, at a size it is sharp at.
 * The frame is 4:3 from md and the sources are square, so a photograph whose subject sits near
 * its top or bottom edge carries its own anchor (`imagePosition` in the category config).
 *
 * It was a full-width photograph until 2026-12-28. The sources are 480px squares, so across a
 * laptop screen each was enlarged three to four times and looked soft, and the band it filled was
 * 304px tall. A photograph only goes back to full width with sources 1920px wide or more.
 *
 * A category with no photograph gets the same band without the frame, never a stock image
 * standing in. A picture that is nearly right is worse than none: the front door already shipped
 * a "flies" tile showing wall decor, and it was the owner who caught it.
 */
export default function CategoryHero({ category }: CategoryHeroProps) {
  const { image, imagePosition, label, tagline } = category;

  return (
    <section className={styles.hero}>
      <Container className={styles.inner}>
        <div className={styles.heading}>
          <p className={styles.eyebrow}>Category</p>
          <h1 className={styles.title}>{label}</h1>
        </div>
        <p className={styles.tagline}>{tagline}</p>

        {image ? (
          <div className={styles.frame}>
            <Image
              src={image}
              alt=""
              fill
              sizes={PHOTO_SIZES}
              style={{ objectFit: 'cover', objectPosition: imagePosition }}
            />
          </div>
        ) : null}
      </Container>
    </section>
  );
}
