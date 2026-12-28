import Image from 'next/image';
import Button from '@/components/controls/button';
import ConditionBadge from '@/features/listings/components/condition-badge';
import Container from '@/components/layout/container';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import { formatPrice } from '@/features/shared/utils/format';
import styles from './home-hero.module.scss';

interface HomeHeroProps {
  listing: ListingWithPhotos;
  image: string;
  /** The photo's focal point (`photoFocus`); absent when it is the center. */
  focus?: { x: number; y: number };
  /** False when the fallback rule picked this listing rather than an editor flagging it. */
  isFeatured: boolean;
}

/**
 * The front door's opening plate.
 *
 * A full-bleed photograph with the copy set over it, which is the design system's own language —
 * its hero is a photograph under a scrim with the headline in DM Serif Display, and its stated
 * intent is "a field-journal design language". A card in a stack would say something else entirely.
 *
 * The title splits across two lines with the second in italic, mirroring the DS's
 * "Built for the / water's edge." treatment: brand voice, not decoration.
 */
export default function HomeHero({ listing, image, focus, isFeatured }: HomeHeroProps) {
  const [head, ...tail] = splitTitle(listing.title);
  const place =
    listing.location_city && listing.location_state
      ? `${listing.location_city}, ${listing.location_state}`
      : null;

  return (
    <section className={styles.hero} aria-labelledby="home-hero-title">
      <Image
        src={image}
        alt=""
        fill
        preload
        fetchPriority="high"
        sizes="100vw"
        className={styles.photo}
        data-lcp="home-hero"
        style={{
          objectFit: 'cover',
          ...(focus && { objectPosition: `${focus.x}% ${focus.y}%` }),
        }}
      />
      {/* Plateau-then-fade, never `to top`. A to-top gradient reaches full strength only at the
          very bottom edge, and this copy sits well above it — the exact structural mistake that
          left ten overlays legible only because the fixture photos happened to be dark. */}
      <div className={styles.scrim} aria-hidden="true" />

      <Container className={styles.inner}>
        <div className={styles.badges}>
          {isFeatured ? <span className={styles.featured}>Featured</span> : null}
          <ConditionBadge condition={listing.condition} size="sm" />
        </div>

        <p className={styles.kicker}>{place ? `${place}` : 'On Nessi'}</p>

        <h2 id="home-hero-title" className={styles.title}>
          {head}
          {tail.length > 0 ? (
            <>
              <br />
              <span className={styles.titleTail}>{tail.join(' ')}</span>
            </>
          ) : null}
        </h2>

        <p className={styles.price}>
          {formatPrice(listing.price_cents)}
          <span className={styles.priceNote}>or best offer</span>
        </p>

        <div className={styles.footer}>
          {listing.seller ? <span className={styles.seller}>{listing.seller.name}</span> : null}
          <Button href={`/listing/${listing.id}`} variant="secondary">
            View Listing
          </Button>
        </div>
      </Container>
    </section>
  );
}

/**
 * Breaks a title so the tail can be set in italic, the way the DS hero does.
 *
 * Half the words, rounded up, stay on the first line — long titles then break near the middle
 * rather than leaving one orphan word, and a two-word title still splits one and one.
 */
function splitTitle(title: string): string[] {
  const words = title.trim().split(/\s+/);
  if (words.length < 2) return words;
  const head = Math.ceil(words.length / 2);
  return [words.slice(0, head).join(' '), ...words.slice(head)];
}
