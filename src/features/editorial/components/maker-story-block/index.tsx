import Photo from '@/components/media/photo';
import Button from '@/components/controls/button';
import SectionHeader from '@/components/layout/section-header';
import styles from './maker-story-block.module.scss';

/**
 * Maker Story Block — the DS's editorial moment
 * (docs/design/v1/components/extraction.md:370-374), set as a spread: a photograph on one half,
 * and on the other a serif pull quote behind a 3px orange rule, who said it, one narrative
 * paragraph and a ghost green CTA, held to the reading measure and centered against the picture.
 *
 * It fills a `Panel inset="flush"`. From `lg` the photograph runs the panel's full height on the
 * RIGHT, flush to its edge (the featured shop's is on the left, so the page's two feature panels
 * do not mirror each other). Below `lg` it stacks, photograph first.
 *
 * The serif face here is deliberate — the DS sanctions DM Serif Display for the pull quote
 * and almost nowhere else. The quote is the largest type in the block: it is what the block is.
 */

/**
 * The frame is the panel's width until `lg` (100vw less the 16px gutters, 24px from `md`). From
 * `lg` it is half the panel — (100vw - 80) / 2, 472–728px, then (100vw - 128) / 2 up to 836px —
 * but as tall as the story beside it, about 650px, so `object-fit: cover` scales a landscape
 * photograph by HEIGHT: a 3:2 photo covering it is about 1000px wide whatever the frame's width.
 * That is 100vw at 1024, 75vw at 1280, 60vw at 1728, and 1080px once the column stops growing.
 */
const PHOTO_SIZES =
  '(max-width: 767px) calc(100vw - 32px), (max-width: 1023px) calc(100vw - 48px), (max-width: 1279px) 100vw, (max-width: 1535px) 75vw, (max-width: 1799px) 60vw, 1080px';

interface MakerStoryBlockProps {
  quote: string;
  author: string;
  shopName: string;
  image: string;
  imageCaption?: string;
  narrative: string;
  ctaLabel: string;
  ctaHref: string;
  /** The section's heading, set above the quote. Rendered only with a `headingId`. */
  title?: string;
  eyebrow?: string;
  /** The id of the `<h2>`, for the section's `aria-labelledby`. */
  headingId?: string;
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
  title,
  eyebrow,
  headingId,
  className,
}: MakerStoryBlockProps) {
  return (
    <div className={[styles.spread, className].filter(Boolean).join(' ')}>
      <figure className={styles.figure}>
        <Photo
          src={image}
          alt={`${author} from ${shopName}`}
          fill
          sizes={PHOTO_SIZES}
          style={{ objectFit: 'cover' }}
        />
        {imageCaption && <figcaption className={styles.caption}>{imageCaption}</figcaption>}
      </figure>
      <div className={styles.story}>
        <div className={styles.copy}>
          {title && headingId && (
            <SectionHeader id={headingId} title={title} eyebrow={eyebrow} size="md" />
          )}
          <div className={styles.text}>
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
      </div>
    </div>
  );
}
