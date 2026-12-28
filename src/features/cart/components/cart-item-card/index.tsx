'use client';

import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { coverFocus, photoFocus } from '@/features/listings/utils/photo-focus';
import IntentLink from '@/components/navigation/intent-link';
import { HiOutlineLocationMarker, HiOutlineX } from 'react-icons/hi';

import Button from '@/components/controls/button';
import QuantityStepper from '@/components/controls/quantity-stepper';
import Pill from '@/components/indicators/pill';
import ConditionBadge from '@/features/listings/components/condition-badge';
import { formatPrice } from '@/features/shared/utils/format';
import {
  getFulfillmentOptions,
  pickupLocationLabel,
  resolveFulfillment,
  type FulfillmentMethod,
} from '@/features/listings/utils/fulfillment';
import type { CartItemWithListing } from '@/features/cart/types/cart';
import { heldByOtherMessage } from '@/features/cart/utils/hold-state';
import { lineItemsCents } from '@/features/cart/utils/cart-totals';

import styles from './cart-item-card.module.scss';

interface CartItemCardProps {
  item: CartItemWithListing;
  onRemove: (cartItemId: string) => void;
  /** Called with the new quantity. Without it the line shows no quantity control. */
  onQuantityChange?: (quantity: number) => void;
  /**
   * Called when the buyer switches this line between shipping and local pickup. Only offered where
   * the listing allows both; without it (the guest cart) the line just says pickup is available.
   */
  onFulfillmentChange?: (method: FulfillmentMethod) => void;
  isRemoving?: boolean;
}

export default function CartItemCard({
  item,
  onRemove,
  onQuantityChange,
  onFulfillmentChange,
  isRemoving = false,
}: CartItemCardProps) {
  const { listing } = item;
  const offers = getFulfillmentOptions(listing);
  const method = resolveFulfillment(listing, item.fulfillment_method);
  const place = pickupLocationLabel(listing);
  const pickupText = place ? `Local Pickup in ${place}` : 'Local Pickup';
  const choiceName = `fulfillment-${item.id}`;

  const thumbnailUrl = listing.cover_photo_url ?? listing.listing_photos[0]?.image_url ?? null;
  const focus = listing.cover_photo_url
    ? coverFocus(listing)
    : photoFocus(listing.listing_photos[0]);
  const href = `/listing/${item.listing_id}`;

  const offerPrice = item.offer_price_cents ?? null;
  const hasPriceChanged = offerPrice == null && item.price_at_add !== listing.price_cents;
  const hasMany = listing.quantity > 1;
  const lineTotal = lineItemsCents({
    priceCents: listing.price_cents,
    offerPriceCents: offerPrice,
    quantity: item.quantity,
  });

  return (
    <article className={styles.card}>
      {/* The title link below is the accessible name for this destination; the photo is a second,
          pointer-only target for the same place, so it stays out of the tab order. */}
      <IntentLink href={href} className={styles.thumbnail} tabIndex={-1} aria-hidden="true">
        {thumbnailUrl ? (
          <Photo
            {...listingThumbnail(thumbnailUrl)!}
            focus={focus}
            alt=""
            fill
            sizes="(max-width: 1279px) 80px, 120px"
            style={{ objectFit: 'cover' }}
          />
        ) : (
          <div className={styles.thumbnailPlaceholder} />
        )}
      </IntentLink>

      <div className={styles.content}>
        <IntentLink href={href} className={styles.title}>
          {listing.title}
        </IntentLink>

        <div className={styles.meta}>
          <ConditionBadge condition={listing.condition} size="sm" />

          <div className={styles.pricing}>
            {offerPrice != null ? (
              <>
                <s className={styles.oldPrice}>{formatPrice(listing.price_cents)}</s>
                <span className={styles.currentPrice}>{formatPrice(offerPrice)}</span>
              </>
            ) : hasPriceChanged ? (
              <>
                <s className={styles.oldPrice}>{formatPrice(item.price_at_add)}</s>
                <span className={styles.currentPrice}>{formatPrice(listing.price_cents)}</span>
              </>
            ) : (
              <span className={styles.currentPrice}>{formatPrice(listing.price_cents)}</span>
            )}
          </div>
        </div>

        {offerPrice != null && (
          <div className={styles.heldNotice}>
            <Pill color="success">Offer Price</Pill>
            {item.quantity > 1 && (
              <span className={styles.heldText}>For one; the rest at the listed price.</span>
            )}
          </div>
        )}

        {hasPriceChanged && (
          <div className={styles.priceChangedNotice}>
            <Pill color="warning">Price Changed</Pill>
          </div>
        )}

        {/* Someone else's checkout holds it for a few minutes; the line stays, and comes back if
            they don't buy. The shopper's own hold is not news to them, so it shows nothing. */}
        {item.hold === 'other' && (
          <div className={styles.heldNotice}>
            <Pill color="warning">Held</Pill>
            <span className={styles.heldText}>{heldByOtherMessage(listing.title)}</span>
          </div>
        )}

        {hasMany && onQuantityChange && (
          <div className={styles.quantityRow}>
            <QuantityStepper
              value={item.quantity}
              min={1}
              max={listing.quantity}
              onChange={onQuantityChange}
            />
            <span className={styles.available}>{listing.quantity} available</span>
          </div>
        )}

        {offers.pickup && offers.ships && onFulfillmentChange ? (
          // A radiogroup, not a fieldset: an sr-only <legend> escapes its clip in some engines
          // and widened the page by the title's length.
          <div
            className={styles.fulfillment}
            role="radiogroup"
            aria-label={`How you get ${listing.title}`}
          >
            {(['shipping', 'pickup'] as const).map((option) => (
              <label
                key={option}
                className={`${styles.fulfillmentOption} ${method === option ? styles.fulfillmentOptionSelected : ''}`}
              >
                <input
                  type="radio"
                  name={choiceName}
                  value={option}
                  checked={method === option}
                  onChange={() => onFulfillmentChange(option)}
                  className={styles.fulfillmentInput}
                />
                {option === 'shipping' ? 'Ship It' : pickupText}
              </label>
            ))}
          </div>
        ) : offers.pickup ? (
          <p className={styles.pickupLine}>
            <HiOutlineLocationMarker aria-hidden="true" />
            {/* Never lowercase the whole phrase: it lowercased the place ("cedar key, fl"). */}
            {offers.ships
              ? `Ships, or Local Pickup${place ? ` in ${place}` : ''}`
              : `${pickupText} Only`}
          </p>
        ) : null}

        {item.quantity > 1 && (
          <p className={styles.lineTotal}>
            {offerPrice != null
              ? `${formatPrice(offerPrice)} + ${item.quantity - 1} × ${formatPrice(listing.price_cents)} = `
              : `${item.quantity} × ${formatPrice(listing.price_cents)} = `}
            <strong>{formatPrice(lineTotal)}</strong>
          </p>
        )}
      </div>

      <Button
        iconOnly
        variant="quiet"
        className={styles.removeButton}
        ariaLabel={`Remove ${listing.title} from cart`}
        loading={isRemoving}
        loader={null}
        disabled={isRemoving}
        onClick={() => onRemove(item.id)}
      >
        <HiOutlineX aria-hidden="true" />
      </Button>
    </article>
  );
}
