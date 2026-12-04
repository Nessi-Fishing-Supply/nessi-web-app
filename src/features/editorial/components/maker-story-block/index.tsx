'use client';

import Photo from '@/components/media/photo';
import Button from '@/components/controls/button';
import styles from './maker-story-block.module.scss';

/**
 * Maker Story Block — the DS's editorial moment
 * (docs/design/v1/components/extraction.md:370-374): a square portrait with a caption, a
 * serif pull quote behind a 3px orange rule, one narrative paragraph and a ghost green CTA.
 *
 * The serif face here is deliberate — the DS sanctions DM Serif Display for the pull quote
 * and almost nowhere else.
 */

interface MakerStoryBlockProps {
  quote: string;
  author: string;
  shopName: string;
  image: string;
  imageCaption?: string;
  narrative: string;
  ctaLabel: string;
  ctaHref: string;
  className?: string;
}

export default function MakerStoryBlock({
  quote,
  author,
  shopName,
  image,
  imageCaption,
  narrative,
  ctaLabel,
  ctaHref,
  className,
}: MakerStoryBlockProps) {
  return (
    <div className={`${styles.block}${className ? ` ${className}` : ''}`}>
      <figure className={styles.figure}>
        <div className={styles.imageWrap}>
          <Photo
            src={image}
            alt={`${author} from ${shopName}`}
            fill
            sizes="(max-width: 767px) calc(100vw - 32px), 200px"
            style={{ objectFit: 'cover' }}
          />
        </div>
        {imageCaption && <figcaption className={styles.caption}>{imageCaption}</figcaption>}
      </figure>
      <div className={styles.content}>
        <blockquote className={styles.pullQuote}>
          <p className={styles.quoteText}>{quote}</p>
          <cite className={styles.cite}>
            {author} &mdash; <span className={styles.shopName}>{shopName}</span>
          </cite>
        </blockquote>
        <p className={styles.narrative}>{narrative}</p>
        <Button href={ctaHref} variant="ghost" className={styles.cta}>
          {ctaLabel}
        </Button>
      </div>
    </div>
  );
}
