'use client';

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Button from '@/components/controls/button';
import Photo from '@/components/media/photo';
import { useAuth } from '@/features/auth/context';
import AddToCartButton from '@/features/cart/components/add-to-cart-button';
import { useCart } from '@/features/cart/hooks/use-cart';
import { useGuestCart } from '@/features/cart/hooks/use-guest-cart';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import { describeListingFulfillmentParts } from '@/features/listings/utils/fulfillment';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { coverFocus, photoFocus } from '@/features/listings/utils/photo-focus';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { formatPrice } from '@/features/shared/utils/format';
import { useBarVisibility } from './use-bar-visibility';
import styles from './sticky-buy-bar.module.scss';

/** The first control inside the in-flow action that can take focus. */
const FOCUSABLE = 'a[href], button:not([disabled])';

interface StickyBuyBarProps {
  /**
   * The page's own primary action (the wrapper around the in-flow Add to cart or Edit listing
   * button). The bar stands in for it whenever it is not fully on screen.
   */
  anchor: HTMLElement | null;
  listing: ListingWithPhotos;
  currentUserId: string | null;
  /** `buy`: Add to cart, then View cart. `own`: the seller's Edit listing. */
  mode: 'buy' | 'own';
  /** The price before a drop, in cents. Struck beside the price when it was higher. */
  previousPriceCents?: number;
}

/**
 * The phone's purchase bar on the listing page: a floating glass panel at the thumb with the
 * photo, the price, one line of context and the page's primary action. Below `lg` only; from `lg`
 * the buy column is sticky beside the gallery and the bar does not render.
 *
 * Timing, the first paint and the page end are `useBarVisibility`. The bar is not in the server
 * HTML (the server cannot know where the fold is); it mounts invisible and inert after hydration
 * and the first measurement shows it or leaves it away. While away it is `inert` and
 * `visibility: hidden`: out of the tab order and out of the accessibility tree. It never takes
 * focus when it appears. `data-action-bar` keeps the document's scroll padding (globals.scss), so
 * a focused control never sits underneath it.
 *
 * It renders into `<body>`, outside `<main>`: it is the page's floating chrome (as the tab bar it
 * replaces is), its own labeled region, and `<main>` keeps exactly one Add to cart.
 *
 * The action is the in-flow one in the same state: `AddToCartButton` itself (same name, busy state,
 * sign-in gate and toasts), then a link to the cart once the listing is in it, named as the in-flow
 * link is; the seller of the listing gets Edit listing.
 */
export default function StickyBuyBar({
  anchor,
  listing,
  currentUserId,
  mode,
  previousPriceCents,
}: StickyBuyBarProps) {
  const mounted = useIsMounted();
  const phase = useBarVisibility(anchor);
  const barRef = useRef<HTMLElement>(null);

  // The bar leaves because the in-flow action is back. If focus was in the bar it would be
  // stranded on an inert control, so it goes to that action, which is on screen (no scroll).
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (phase !== 'hidden' || !bar || !anchor || !bar.contains(document.activeElement)) return;
    const { top, bottom } = anchor.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) return;
    anchor.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
  }, [phase, anchor]);

  if (!mounted) return null;

  const photo = (listing.listing_photos ?? []).find((p) => p.thumbnail_url || p.image_url);
  const thumb = photo
    ? listingThumbnail(photo.image_url, photo.thumbnail_url)
    : listingThumbnail(listing.cover_photo_url);
  const focus = photo ? photoFocus(photo) : coverFocus(listing);
  const wasPrice =
    previousPriceCents !== undefined && previousPriceCents > listing.price_cents
      ? previousPriceCents
      : null;

  const price = (
    <p className={styles.priceLine}>
      <span className={styles.price}>{formatPrice(listing.price_cents)}</span>
      {wasPrice !== null && (
        <s className={styles.wasPrice}>
          <span className="sr-only">Was </span>
          {formatPrice(wasPrice)}
        </s>
      )}
    </p>
  );

  return createPortal(
    <section
      ref={barRef}
      className={styles.bar}
      aria-label={mode === 'own' ? 'Your Listing' : 'Buy This Item'}
      data-action-bar="lg"
      data-state={phase}
      inert={phase !== 'shown'}
    >
      {thumb && (
        <span className={styles.thumb}>
          {/* 44px square at every width the bar renders. */}
          <Photo {...thumb} focus={focus} alt="" fill sizes="44px" className={styles.thumbPhoto} />
        </span>
      )}
      {mode === 'own' ? (
        <>
          <Summary price={price} note="Your Listing" />
          <span className={styles.action}>
            <Button href={`/dashboard/listings/${listing.id}/edit`}>Edit Listing</Button>
          </span>
        </>
      ) : (
        <BuyContent listing={listing} currentUserId={currentUserId} price={price} />
      )}
    </section>,
    document.body,
  );
}

/** The price and the one line under it. The line is keyed, so a new one fades in. */
function Summary({ price, note, tone }: { price: ReactNode; note: string; tone?: 'success' }) {
  return (
    <div className={styles.summary}>
      {price}
      <p key={note} className={`${styles.note}${tone ? ` ${styles.noteSuccess}` : ''}`}>
        {note}
      </p>
    </div>
  );
}

/**
 * Whether the listing is in the viewer's cart: the account cart for a member, the device's cart
 * for a guest. The same reading `AddToCartButton` makes, so the bar and the in-flow button agree.
 */
function useInCart(listingId: string): boolean {
  const { user } = useAuth();
  const cart = useCart();
  const guestCart = useGuestCart();
  return user
    ? !!cart.data?.some((item) => item.listing_id === listingId)
    : guestCart.isInCart(listingId);
}

interface BuyContentProps {
  listing: ListingWithPhotos;
  currentUserId: string | null;
  price: ReactNode;
}

/** A buyer's bar: the shipping line and Add to cart, then "In your cart" and View cart. */
function BuyContent({ listing, currentUserId, price }: BuyContentProps) {
  const inCart = useInCart(listing.id);
  const viewCartRef = useRef<HTMLAnchorElement>(null);
  // Adding swaps the pressed button for the cart link. A keyboard user's focus goes with it
  // rather than falling to <body>, as `AddToCartButton` does for its own in-flow link.
  const adoptFocus = useRef(false);

  useEffect(() => {
    if (!inCart || !adoptFocus.current) return;
    adoptFocus.current = false;
    const active = document.activeElement;
    if (!active || active === document.body) viewCartRef.current?.focus();
  }, [inCart]);

  return (
    <>
      <Summary
        price={price}
        note={inCart ? 'In Your Cart' : describeListingFulfillmentParts(listing)[0]}
        tone={inCart ? 'success' : undefined}
      />
      <span
        key={inCart ? 'cart' : 'add'}
        className={styles.action}
        onClickCapture={() => {
          adoptFocus.current = true;
        }}
      >
        {inCart ? (
          <Button href="/cart" ref={viewCartRef} ariaLabel="In Your Cart · View Cart">
            View Cart
          </Button>
        ) : (
          <AddToCartButton
            listingId={listing.id}
            priceCents={listing.price_cents}
            currentUserId={currentUserId}
            sellerId={listing.seller_id}
            shopId={listing.shop_id}
            fullWidth={false}
            emphasis="primary"
          />
        )}
      </span>
    </>
  );
}
