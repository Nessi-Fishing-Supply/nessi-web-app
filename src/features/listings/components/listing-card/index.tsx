'use client';

import { memo, useRef, useState } from 'react';
import type React from 'react';
import { HiChevronLeft, HiChevronRight } from 'react-icons/hi';
import IntentLink from '@/components/navigation/intent-link';
import Photo from '@/components/media/photo';
import styles from './listing-card.module.scss';
import ConditionBadge from '@/features/listings/components/condition-badge';
import PriceDisplay from '@/features/listings/components/price-display';
import WatchButton from '@/features/watchlist/components/watch-button';
import SellerLine from '@/components/indicators/seller-line';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { photoFocus } from '@/features/listings/utils/photo-focus';

/**
 * The card photo's `sizes` per layout: the rendered photo width (column less the card's own
 * padding, 8px a side below md, 12px from md) at each breakpoint. Measured from the CSS:
 *
 * - `grid`: `ListingGrid` beside the dashboard's side nav (Saved). 2-up below md (16px gutters,
 *   8px gap: 50vw - 20px a column, less 16px), 3-up at md, 4-up at lg (~250px at most).
 * - `profileGrid`: `ListingGrid wide` with the page column to itself (a shop's storefront, a
 *   member's profile), pulled out by the card's padding as Home's grid is: `homeGrid` up to
 *   1535px, then 5-up, (1384px - 32px) / 5 - 24px = 247px.
 * - `results`: search and category pages. The filter rail starts closed, so this is the same
 *   width as `grid` (~250px); with the rail open the cards are ~200px and the request is a little
 *   generous, which costs less than a soft photo on the page's first paint.
 * - `strip`: `ListingScrollStrip`, 160px items (144px photo); at lg 220px items (~200px), or,
 *   contained, five across the page column: (1384px - 64px) / 5 - 24px = 240px at most.
 *
 * Home (test/home-wide-1800) is measured against its own 1440px page (a 1360px column; gutters of 16px, 24px
 * from md, 40px from lg). Both pull their cards out by the card's padding (8px, 12px from md) so
 * the photos sit on the column's edges, with 8px between cards.
 *
 * - `homeGrid`: "Just listed". 2-up, (100vw - 32px + 16px - 8px) / 2 - 16px; 3-up from md,
 *   (100vw - 48px + 24px - 16px) / 3 - 24px; 4-up from lg, (100vw - 80px + 24px - 24px) / 4 -
 *   24px; from 1440 (1384px - 24px) / 4 - 24px = 316px.
 * - `homeRow`: the merchandised rows. 2.4 across a phone and 3.4 across a tablet (a scrolling
 *   strip W = 100vw - 16px, 100vw - 24px from md); 4-up from lg, as above; 5-up from xl,
 *   (100vw - 56px - 32px) / 5 - 24px; from 1440 (1384px - 32px) / 5 - 24px = 246px.
 * - `homeRow4`: a row with only four listings, which stays 4-up from lg.
 */
const DENSE_BELOW_LG =
  '(max-width: 767px) calc(41.67vw - 29px), (max-width: 1023px) calc(29.41vw - 38px)';
const FOUR_UP_FROM_LG = '(max-width: 1439px) calc(25vw - 44px), 316px';

export const CARD_PHOTO_SIZES = {
  grid: '(max-width: 767px) calc(50vw - 36px), (max-width: 1023px) calc(33vw - 40px), 250px',
  results: '(max-width: 767px) calc(50vw - 36px), (max-width: 1023px) calc(33vw - 40px), 250px',
  strip: '(max-width: 1023px) 144px, 240px',
  homeGrid: `(max-width: 767px) calc(50vw - 28px), (max-width: 1023px) calc(33.33vw - 37px), ${FOUR_UP_FROM_LG}`,
  profileGrid:
    '(max-width: 767px) calc(50vw - 28px), (max-width: 1023px) calc(33.33vw - 37px), ' +
    '(max-width: 1439px) calc(25vw - 44px), (max-width: 1535px) 316px, 247px',
  homeRow: `${DENSE_BELOW_LG}, (max-width: 1279px) calc(25vw - 44px), (max-width: 1439px) calc(20vw - 42px), 246px`,
  homeRow4: `${DENSE_BELOW_LG}, ${FOUR_UP_FROM_LG}`,
  // The storefront's "Popular in this shop" row (shops/components/storefront/storefront-popular),
  // 1.4 cards across a phone, 2.4 a tablet, then 3-up, (100vw - 56px - 16px) / 3 - 24px; from
  // 1440 (1384px - 16px) / 3 - 24px = 432px.
  shopRow:
    '(max-width: 767px) calc(71.43vw - 33px), (max-width: 1023px) calc(41.67vw - 40px), ' +
    '(max-width: 1439px) calc(33.33vw - 48px), 432px',
} as const;

/**
 * A card shows at most this many photos. The strip is a taste of the listing, not its gallery:
 * the listing page has every photo, and three bounds what one hovered card can fetch.
 */
export const MAX_CARD_PHOTOS = 3;

export type CardPhotoLayout = keyof typeof CARD_PHOTO_SIZES;

interface ListingCardProps {
  listing: ListingWithPhotos;
  /**
   * The route's LCP image: preloads the first photo at high priority. One card per route, and
   * only where a card is the LCP element (see `Photo`). Never in a strip or below the fold.
   */
  preload?: boolean;
  /**
   * Which layout the card sits in; sets the photo's `sizes`, and is written to the root as
   * `data-layout` so the stylesheet can size the Home layouts for the wide column.
   */
  layout?: CardPhotoLayout;
  /**
   * Retained so existing call sites keep compiling; it no longer changes the card. The card is
   * one component whose phone and desktop looks come from breakpoints in its own stylesheet, so
   * a grid cannot put the wrong density in the wrong column count.
   */
  density?: 'comfortable' | 'compact';
  /** The price before a drop, in cents. Renders the struck-through old price beside the new one. */
  previousPriceCents?: number;
  /**
   * Leaves the seller line out. For a grid where one seller owns every card and the page already
   * says who (a shop's storefront, a member's profile, "More from …"): the name on every card is
   * the heading repeated. The rest of the card closes up; nothing holds the line's place.
   */
  hideSeller?: boolean;
  /**
   * A picture of the card, for showing a seller how a listing will look (the sell wizard's
   * Review step). No save heart and no photo arrows, one photo, and the whole card is `inert`:
   * a preview never offers a control that does nothing.
   */
  preview?: boolean;
}

/**
 * The marketplace product card, on the busiest surface in the app.
 *
 * Four structural rules are load-bearing:
 *
 * 1. The root is an `<article>`, not an `<a>`. The title carries the only card-wide link and
 *    stretches it over the card with `::after`, which is what lets the seller name be a real link
 *    without nesting anchors — invalid HTML the browser silently unnests.
 * 2. Nothing hijacks that link. An `onClick` calling `preventDefault()` cost Cmd-click, ctrl-click
 *    and middle-click their meaning, on the one surface where opening several listings in tabs is
 *    the whole behavior.
 * 3. Photos share one frame (a single aspect ratio, a neutral fill behind the photo while it loads, a
 *    hairline inner border), so a grid reads as a catalog and not as a pile of snapshots.
 * 4. Photos are a CSS scroll-snap strip, not a carousel library. It swipes natively on touch, ships
 *    no JavaScript, and cannot reproduce the min-content blowout the old Swiper caused.
 * 5. Only the first photo loads until someone reaches for the strip. Every slide's frame is
 *    rendered (so the strip scrolls, and its name counts every photo it holds), but slides 2+ get
 *    their image on the first hover, touch, focus, scroll, arrow key or arrow button. A
 *    horizontal scroller within the browser's lazy-load distance loads every slide, so before
 *    this most of a results page's image bytes were photos nobody could see (audit 2026-12-03,
 *    P-6).
 * 6. Hover shows a previous and a next arrow over the photo, and nothing zooms. Both are there on
 *    every multi-photo card and the photos go round: next on the last photo shows the first,
 *    previous on the first shows the last, so neither ever dead-ends. The arrows are a pointer
 *    convenience over the same strip: hidden from assistive tech and out of the Tab order (the
 *    strip is already one named stop that the arrow keys scroll, round the same way), siblings
 *    of the scroller rather than children of a link, and above the title's stretched link, so
 *    pressing one can only ever scroll.
 */
/**
 * Moves the strip one photo (its own width) back or forward, round the ends: past the last of
 * its `count` photos is the first, before the first is the last. Scroll-snap holds it there. The
 * one scroll both the arrow keys and the hover arrows use, so they behave identically.
 *
 * It scrolls to a photo, not by a width. A second press lands while the first is still gliding,
 * and "one width from here" would then stop between two photos and snap back to the nearer one,
 * so two presses moved one photo about half the time. Counting from the photo the strip is
 * heading for (the next whole one in the direction pressed) makes two presses two photos.
 *
 * A step glides; a wrap jumps. The strip holds only its real slides (no clones), so the only
 * glide to the other end runs backwards across every photo in between, the opposite of the
 * direction pressed. A cut reads as "the next photo"; the rewind reads as a mistake. It is also
 * what `useSnapCarousel` does for the photo viewer's loop. Everything is instant under reduced
 * motion.
 */
function scrollStrip(strip: HTMLElement, direction: 1 | -1, count: number) {
  const width = strip.clientWidth;
  if (!width || count < 2) return;
  const at = strip.scrollLeft / width;
  const from = direction > 0 ? Math.ceil(at - 0.05) : Math.floor(at + 0.05);
  const target = from + direction;
  const wraps = target < 0 || target > count - 1;
  const reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  strip.scrollTo({
    left: (wraps ? (target < 0 ? count - 1 : 0) : target) * width,
    behavior: wraps || reduceMotion ? 'auto' : 'smooth',
  });
}

/** A press on a hover arrow scrolls; it must not also pull keyboard focus onto a hidden control. */
function keepFocus(event: React.MouseEvent) {
  event.preventDefault();
}

function ListingCard({
  listing,
  preload = false,
  layout = 'grid',
  density = 'comfortable',
  previousPriceCents,
  hideSeller = false,
  preview = false,
}: ListingCardProps) {
  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const revealPhotos = () => setShowAllPhotos(true);
  const stripRef = useRef<HTMLDivElement>(null);
  // Everything below (slides, the strip's name, the arrows, where the strip wraps) counts these,
  // never the listing's full set. A preview is a still: its cover photo and nothing to step to.
  const photos = (listing.listing_photos ?? [])
    .filter((photo) => photo.thumbnail_url || photo.image_url)
    .slice(0, preview ? 1 : MAX_CARD_PHOTOS);
  const photoCount = photos.length;
  const seller = hideSeller ? null : listing.seller;
  const isDrop = previousPriceCents !== undefined && previousPriceCents > listing.price_cents;
  const sellerHref = seller
    ? `/${seller.kind === 'shop' ? 'shop' : 'member'}/${seller.slug}`
    : null;

  // A wrap is a step like any other: it reveals the photos too.
  const stepPhotos = (direction: 1 | -1) => {
    revealPhotos();
    if (stripRef.current) scrollStrip(stripRef.current, direction, photoCount);
  };

  return (
    <article className={styles.card} data-density={density} data-layout={layout} inert={preview}>
      <div className={styles.carousel}>
        <span className={styles.conditionBadge}>
          <ConditionBadge condition={listing.condition} size="sm" />
        </span>
        {preview ? null : (
          <WatchButton
            listingId={listing.id}
            listingTitle={listing.title}
            className={styles.watchButton}
          />
        )}
        {/* A multi-photo strip scrolls, and a scroll container must be reachable by keyboard
            (axe scrollable-region-focusable): it is one named tab stop, and the arrow keys move
            a photo at a time. A single photo does not scroll, so it is not a stop at all. */}
        <div
          ref={stripRef}
          className={styles.photos}
          data-photos
          {...(photoCount > 1
            ? {
                role: 'group',
                'aria-label': `${listing.title}: ${photoCount} photos`,
                tabIndex: 0,
                onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
                  revealPhotos();
                  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                  event.preventDefault();
                  scrollStrip(event.currentTarget, event.key === 'ArrowRight' ? 1 : -1, photoCount);
                },
                onPointerEnter: revealPhotos,
                onTouchStart: revealPhotos,
                onFocus: revealPhotos,
                onScroll: revealPhotos,
              }
            : { tabIndex: -1 })}
        >
          {photos.map((photo, index) => {
            const source = listingThumbnail(photo.image_url, photo.thumbnail_url);
            if (!source) return null;
            return (
              /* Decorative by composition: the title link already names the destination, so these
                 are hidden and unfocusable. A tap still opens the listing (a client navigation,
                 prefetched on touch); a drag scrolls, because browsers do not fire `click` after a
                 scroll gesture. */
              <IntentLink
                key={photo.id || index}
                href={`/listing/${listing.id}`}
                className={styles.slide}
                data-slide
                aria-hidden="true"
                tabIndex={-1}
              >
                {index === 0 || showAllPhotos ? (
                  <Photo
                    {...source}
                    focus={photoFocus(photo)}
                    alt=""
                    fill
                    sizes={CARD_PHOTO_SIZES[layout]}
                    className={styles.photo}
                    preload={preload && index === 0}
                    data-lcp={preload && index === 0 ? 'card-photo' : undefined}
                  />
                ) : null}
              </IntentLink>
            );
          })}
        </div>
        {/* Both arrows on any card with more than one photo (they wrap, so neither is ever a
            dead end), neither on a single photo or a preview. The card keeps no position of its
            own: it shows no dots or counter, and the helper reads where the strip is when
            pressed. Shown on hover where the photo has room for them (the stylesheet: from md,
            and from xl in a scroll strip); smaller photos are swiped. */}
        {photoCount > 1 ? (
          <button
            type="button"
            className={`${styles.arrow} ${styles.arrowPrev}`}
            data-arrow="prev"
            tabIndex={-1}
            aria-hidden="true"
            onMouseDown={keepFocus}
            onClick={() => stepPhotos(-1)}
          >
            <HiChevronLeft />
          </button>
        ) : null}
        {photoCount > 1 ? (
          <button
            type="button"
            className={`${styles.arrow} ${styles.arrowNext}`}
            data-arrow="next"
            tabIndex={-1}
            aria-hidden="true"
            onMouseDown={keepFocus}
            onClick={() => stepPhotos(1)}
          >
            <HiChevronRight />
          </button>
        ) : null}
      </div>
      <div className={styles.contentWrapper}>
        {/* Price above title: the design system's card order (live-ds-structural-diff, product
            card), and the composition the program spec assigns to SP2. */}
        {/* No className: PriceDisplay owns its own type and color for the `card` context, and
            the `styles.price` this used to pass resolved to undefined — the stylesheet never had
            the rule, so it was decorating nothing. */}
        <PriceDisplay
          price={listing.price_cents}
          context="card"
          variant={isDrop ? 'price-drop' : 'standard'}
          originalPrice={isDrop ? previousPriceCents : undefined}
        />
        <h3 className={styles.title}>
          <IntentLink href={`/listing/${listing.id}`} className={styles.titleLink}>
            {listing.title}
          </IntentLink>
        </h3>
        {seller && sellerHref ? (
          <IntentLink href={sellerHref} className={styles.sellerLink}>
            <SellerLine seller={seller} className={styles.seller} />
          </IntentLink>
        ) : null}
        {listing.shipping_paid_by === 'seller' ? (
          <p className={styles.shipping}>Free Shipping</p>
        ) : null}
      </div>
    </article>
  );
}

/**
 * Memoized: a card re-renders only when its own props change. Its props are a listing object from
 * the query cache (the same reference until that listing's data changes) and primitives, so the
 * shallow comparison holds. Without it, every state change in a grid's parent re-rendered every
 * card in the grid: opening the filter sheet (`setSheetOpen` in `FilteredResults`), focusing or
 * typing in Browse's search field (`draft` / `fieldFocused` in `BrowseSearch`, once per
 * keystroke) and each infinite-scroll page re-rendered all 24 to 60 cards on the main thread,
 * which is where the 160 ms "open filter panel" interaction spent its time (audit 3.3).
 */
export default memo(ListingCard);
