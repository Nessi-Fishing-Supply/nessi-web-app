import Link from 'next/link';
import { HiArrowSmDown } from 'react-icons/hi';
import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { photoFocus } from '@/features/listings/utils/photo-focus';
import { formatPrice } from '@/features/shared/utils/format';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import styles from './price-drop-card.module.scss';

/** The photo is a fixed square: 96px, and 120px from md. */
const PHOTO_SIZES = '(max-width: 767px) 96px, 120px';

interface PriceDropCardProps {
  listing: ListingWithPhotos;
  /** The price before the drop, in cents. */
  previousPriceCents: number;
}

/**
 * A listing whose price came down, told as a deal: the photo beside the words, the saving first
 * ("Down $40"), then the title, the new price and the old one struck through.
 *
 * Home's "Price Drops" uses it instead of the product card so the row reads as its own thing: the
 * point of this row is the number that changed, and the product card gives that one small struck
 * figure. The whole card is one link; saving and browsing photos belong to the listing page.
 */
export default function PriceDropCard({ listing, previousPriceCents }: PriceDropCardProps) {
  const cover = listing.listing_photos.find((photo) => photo.thumbnail_url || photo.image_url);
  const source = cover ? listingThumbnail(cover.image_url, cover.thumbnail_url) : null;
  const saved = previousPriceCents - listing.price_cents;
  const place = [listing.location_city, listing.location_state].filter(Boolean).join(', ');

  return (
    <article className={styles.card}>
      <Link href={`/listing/${listing.id}`} className={styles.link}>
        <div className={styles.photo}>
          {source ? (
            // Named by the title beside it, so the photo has nothing to say twice.
            <Photo
              {...source}
              focus={photoFocus(cover)}
              alt=""
              fill
              sizes={PHOTO_SIZES}
              style={{ objectFit: 'cover' }}
            />
          ) : null}
        </div>
        <div className={styles.body}>
          <p className={styles.saving}>
            <HiArrowSmDown aria-hidden="true" />
            Down {formatPrice(saved)}
          </p>
          <h3 className={styles.title}>{listing.title}</h3>
          <p className={styles.prices}>
            <span className={styles.price}>{formatPrice(listing.price_cents)}</span>
            <s className={styles.was}>
              <span className="sr-only">was </span>
              {formatPrice(previousPriceCents)}
            </s>
          </p>
          {place ? <p className={styles.place}>{place}</p> : null}
        </div>
      </Link>
    </article>
  );
}
