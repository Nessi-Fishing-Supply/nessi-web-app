'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { HiOutlineLocationMarker, HiOutlineTruck } from 'react-icons/hi';
import { FlagTrigger } from '@/features/flags';
import PhotoGallery from '@/features/listings/components/photo-gallery';
import PhotoViewer from '@/components/layout/photo-viewer';
import SellerStrip from '@/features/listings/components/seller-strip';
import ExpandableSection from '@/features/listings/components/expandable-section';
import CollapsibleCard from '@/components/layout/collapsible-card';
import ConditionBadge from '@/features/listings/components/condition-badge';
import ShareButton from '@/features/listings/components/share-button';
import SimilarItemsStrip from '@/features/listings/components/similar-items-strip';
import MoreFromSellerStrip from '@/features/listings/components/more-from-seller-strip';
import { useRouter } from 'next/navigation';
import Button from '@/components/controls/button';
import BuyerProtection from '@/components/indicators/buyer-protection';
import Container from '@/components/layout/container';
import OfferSheet from '@/features/messaging/components/offer-sheet';
import AddToCartButton from '@/features/cart/components/add-to-cart-button';
import WatchButton from '@/features/watchlist/components/watch-button';
import { formatPrice } from '@/features/shared/utils/format';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import { getCategoryLabel } from '@/features/listings/constants/category';
import { formatListingAttributes } from '@/features/listings/utils/listing-attributes';
import {
  describeListingFulfillment,
  getFulfillmentOptions,
  pickupLocationLabel,
} from '@/features/listings/utils/fulfillment';
import { useIncrementViewCount, useDuplicateListing } from '@/features/listings/hooks/use-listings';
import { addRecentlyViewed } from '@/features/recently-viewed';
import { useToast } from '@/components/indicators/toast/context';
import { useAuth } from '@/features/auth/context';
import { useCreateThread } from '@/features/messaging/hooks/use-create-thread';
import useContextStore from '@/features/context/stores/context-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import type { ListingWithPhotos, SellerIdentity } from '@/features/listings/types/listing';
import styles from './listing-detail.module.scss';

type Props = {
  listing: ListingWithPhotos;
  seller: SellerIdentity | null;
  currentUserId: string | null;
};

/** Past this many characters the display serif steps down so a long title does not run five lines. */
const LONG_TITLE_CHARS = 60;

function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  // UTC so the server render and the browser agree on the day.
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function ListingDetail({ listing, seller, currentUserId }: Props) {
  const router = useRouter();
  const { showToast } = useToast();
  const { isAuthenticated, user } = useAuth();
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [isOfferSheetOpen, setIsOfferSheetOpen] = useState(false);
  // The inline buy buttons. The sticky bar only appears once they have scrolled off the top, so a
  // buyer never sees two Add to Cart buttons stacked on the same screen.
  const [buyEl, setBuyEl] = useState<HTMLDivElement | null>(null);
  const [buyScrolledAway, setBuyScrolledAway] = useState(false);

  const { mutate: incrementView } = useIncrementViewCount();
  const duplicateMutation = useDuplicateListing();
  const { mutate: createThread, isPending: isThreadPending } = useCreateThread({
    onSuccess: (thread) => {
      router.push(`/dashboard/messages/${thread.id}`);
    },
    onError: () => {
      showToast({
        type: 'error',
        message: 'Could not open conversation',
        description: 'Please try again.',
      });
    },
  });

  useEffect(() => {
    if (!buyEl || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      setBuyScrolledAway(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(buyEl);
    return () => observer.disconnect();
  }, [buyEl]);

  useEffect(() => {
    incrementView(listing.id);
    addRecentlyViewed(listing.id);
  }, [listing.id, incrementView]);

  const activeContext = useContextStore.use.activeContext();
  const isShopContext = activeContext.type === 'shop';

  const photos = listing.listing_photos ?? [];
  const isSold = listing.status === 'sold';
  // Context-aware ownership: in shop context, only show "Edit" for that shop's listings.
  // In member context, only show "Edit" for member-owned listings (shop_id is null).
  const isOwnListing = isShopContext
    ? listing.shop_id === activeContext.shopId
    : currentUserId === listing.seller_id && !listing.shop_id;
  // Detect member viewing their own shop's listing — show "Switch to shop" prompt
  const isOwnShopListing =
    !isShopContext && currentUserId === listing.seller_id && !!listing.shop_id;
  const ownShopName = isOwnShopListing && seller?.type === 'shop' ? seller.shop_name : null;
  const sellerDisplayName = seller
    ? seller.type === 'shop'
      ? seller.shop_name
      : `${seller.first_name} ${seller.last_name}`.trim()
    : null;
  const conditionTier = CONDITION_TIERS.find((t) => t.value === listing.condition);

  function handleDuplicate() {
    duplicateMutation.mutate(listing.id, {
      onSuccess: (newDraft) => {
        showToast({
          type: 'success',
          message: 'Listing duplicated as draft',
          description: 'Add photos to publish.',
        });
        router.push(`/dashboard/listings/new?draftId=${newDraft.id}`);
      },
      onError: () =>
        showToast({
          type: 'error',
          message: 'Failed to duplicate',
          description: 'Please try again.',
        }),
    });
  }

  function handleMessageSeller() {
    if (!isAuthenticated) {
      useAuthModalStore.getState().openLogin({
        reason: 'message-seller',
        subject: sellerDisplayName,
        continueWith: {
          kind: 'run',
          run: (userId) =>
            createThread({
              type: 'inquiry',
              participantIds: [userId, listing.seller_id],
              roles: ['buyer', 'seller'],
              listingId: listing.id,
            }),
        },
      });
      return;
    }
    createThread({
      type: 'inquiry',
      participantIds: [user!.id, listing.seller_id],
      roles: ['buyer', 'seller'],
      listingId: listing.id,
    });
  }

  function handleMakeOffer() {
    if (!isAuthenticated) {
      useAuthModalStore.getState().openLogin({
        reason: 'make-offer',
        subject: listing.title,
        continueWith: { kind: 'run', run: () => setIsOfferSheetOpen(true) },
      });
      return;
    }
    setIsOfferSheetOpen(true);
  }

  function handlePhotoTap(index: number) {
    setLightboxIndex(index);
    setIsLightboxOpen(true);
  }

  // Shipping terms and local pickup in one line (src/features/listings/utils/fulfillment.ts).
  // Pickup names the city and state only — never a street.
  const fulfillment = getFulfillmentOptions(listing);
  const isPickupOnly = fulfillment.pickup && !fulfillment.ships;
  const shippingLine = describeListingFulfillment(listing);
  const pickupPlace = pickupLocationLabel(listing);
  const attributeRows = formatListingAttributes(listing.category, listing.attributes);

  const listedDate = formatDate(listing.published_at ?? listing.created_at);
  const soldDate = listing.sold_at ? formatDate(listing.sold_at) : null;
  const watcherCount = listing.watcher_count ?? 0;
  const metaLine = useMemo(
    () =>
      [
        listedDate ? `Listed ${listedDate}` : null,
        watcherCount > 0 ? `${watcherCount} watching` : null,
      ]
        .filter(Boolean)
        .join(' · '),
    [listedDate, watcherCount],
  );
  const isLongTitle = listing.title.length > LONG_TITLE_CHARS;

  return (
    /* A Container, not a local `max-width: 1200px`. Same measure, same gutter ramp and same left
       edge as every other page and as the footer — the cap here happened to be right, but a page
       that spells its own column is one rename away from disagreeing with the rest. */
    <Container className={styles.page}>
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <ol className={styles.crumbList}>
          <li>
            <Link href="/">Home</Link>
          </li>
          <li>
            <Link href={`/category/${listing.category}`}>{getCategoryLabel(listing.category)}</Link>
          </li>
          <li aria-current="page" className={styles.crumbCurrent}>
            {listing.title}
          </li>
        </ol>
      </nav>
      {/* Two-column wrapper at lg */}
      <div className={styles.layout}>
        {/* Left column: Gallery */}
        <div className={styles.galleryColumn}>
          <div className={styles.galleryWrapper}>
            <PhotoGallery
              photos={photos}
              title={listing.title}
              onPhotoTap={handlePhotoTap}
              isSold={isSold}
            />
            {!isOwnListing && (
              <div className={styles.watchButtonOverlay}>
                <WatchButton listingId={listing.id} listingTitle={listing.title} />
              </div>
            )}
          </div>
        </div>

        {/* Right column: Details + Actions */}
        <div className={styles.detailsColumn}>
          {/* Condition badge */}
          <div className={styles.conditionRow}>
            <ConditionBadge condition={listing.condition} size="md" />
            {listing.quantity > 1 && (
              <span className={styles.quantityBadge}>{listing.quantity} available</span>
            )}
            <ShareButton listingId={listing.id} listingTitle={listing.title} />
          </div>

          {/* Title */}
          <h1 className={`${styles.title}${isLongTitle ? ` ${styles.titleLong}` : ''}`}>
            {listing.title}
          </h1>

          {isSold ? (
            /* A sold listing is not for sale, so it shows no live price and no shipping promise. */
            <div className={styles.priceRow}>
              <span className={styles.soldLine}>Sold{soldDate ? ` · ${soldDate}` : ''}</span>
            </div>
          ) : (
            <>
              <div className={styles.priceRow}>
                <span className={styles.price}>{formatPrice(listing.price_cents)}</span>
              </div>
              {shippingLine && (
                <div className={styles.shippingRow}>
                  {isPickupOnly ? (
                    <HiOutlineLocationMarker className={styles.shippingIcon} aria-hidden="true" />
                  ) : (
                    <HiOutlineTruck className={styles.shippingIcon} aria-hidden="true" />
                  )}
                  <span
                    className={
                      listing.shipping_paid_by === 'seller'
                        ? styles.shippingFree
                        : styles.shippingLabel
                    }
                  >
                    {shippingLine}
                  </span>
                </div>
              )}
              {metaLine && <p className={styles.metaLine}>{metaLine}</p>}
            </>
          )}

          {/* Action buttons */}
          {isSold ? (
            <>
              <div className={styles.soldBanner}>
                <span className={styles.soldText}>This listing has sold</span>
              </div>
              {isOwnListing && (
                <div className={styles.actionButtons}>
                  <Button
                    variant="secondary"
                    outline
                    fullWidth
                    onClick={handleDuplicate}
                    disabled={duplicateMutation.isPending}
                    loading={duplicateMutation.isPending}
                  >
                    {duplicateMutation.isPending ? 'Duplicating...' : 'Duplicate as draft'}
                  </Button>
                </div>
              )}
            </>
          ) : isOwnListing ? (
            <div className={styles.actionButtons}>
              <Link href={`/dashboard/listings/${listing.id}/edit`}>
                <Button variant="primary" fullWidth>
                  Edit listing
                </Button>
              </Link>
              <Button
                variant="secondary"
                outline
                fullWidth
                onClick={handleDuplicate}
                disabled={duplicateMutation.isPending}
                loading={duplicateMutation.isPending}
              >
                {duplicateMutation.isPending ? 'Duplicating...' : 'Duplicate as draft'}
              </Button>
            </div>
          ) : isOwnShopListing ? (
            <>
              <div className={styles.shopContextNotice}>
                <span className={styles.shopContextText}>
                  You&apos;re an admin of {ownShopName ?? 'this shop'}. Switch to edit this listing.
                </span>
                <Button
                  variant="secondary"
                  outline
                  ariaLabel="Switch account"
                  onClick={() => useShellStore.getState().openContextSheet()}
                >
                  Switch
                </Button>
              </div>
              <div className={styles.actionButtons} ref={setBuyEl}>
                <AddToCartButton
                  listingId={listing.id}
                  priceCents={listing.price_cents}
                  currentUserId={currentUserId}
                  sellerId={listing.seller_id}
                  shopId={listing.shop_id}
                  fullWidth
                  emphasis="primary"
                />
                <Button variant="secondary" fullWidth outline onClick={handleMakeOffer}>
                  Make an offer
                </Button>
              </div>
              <div className={styles.protection}>
                <BuyerProtection />
              </div>
            </>
          ) : isShopContext ? (
            <div className={styles.shopContextNotice}>
              <span className={styles.shopContextText}>
                Switch to your member account to purchase
              </span>
              <Button
                variant="secondary"
                outline
                ariaLabel="Switch account"
                onClick={() => useShellStore.getState().openContextSheet()}
              >
                Switch
              </Button>
            </div>
          ) : (
            <>
              <div className={styles.actionButtons} ref={setBuyEl}>
                {/* No "Buy Now". There was one, `disabled` on every listing in the app with
                  aria-label "Buy Now — Coming Soon", drawn as the filled primary directly above a
                  working Add to Cart that was drawn as the outlined alternative. The loudest
                  control on the busiest page did nothing, and the one that worked looked like the
                  alternative to it. Checkout runs through the cart; the cart button says so. */}
                <AddToCartButton
                  listingId={listing.id}
                  priceCents={listing.price_cents}
                  currentUserId={currentUserId}
                  sellerId={listing.seller_id}
                  shopId={listing.shop_id}
                  fullWidth
                  emphasis="primary"
                />
                <Button variant="secondary" fullWidth outline onClick={handleMakeOffer}>
                  Make an offer
                </Button>
                <button
                  type="button"
                  className={styles.messageLink}
                  onClick={handleMessageSeller}
                  disabled={isThreadPending}
                  aria-busy={isThreadPending}
                >
                  {isThreadPending ? 'Opening chat...' : 'Message seller'}
                </button>
              </div>
              <div className={styles.protection}>
                <BuyerProtection />
              </div>
            </>
          )}

          {/* Seller strip */}
          {seller && (
            <div className={styles.sellerSection}>
              <SellerStrip
                seller={seller}
                fallbackLocation={
                  [listing.location_city, listing.location_state].filter(Boolean).join(', ') || null
                }
              />
            </div>
          )}
        </div>

        {/* Below the gallery, in the left column at lg. They sit inside .layout so the row is as
            tall as the whole left column: the buy column is sticky within that row, and when the
            row was only the gallery's height it scrolled away after the first screen. */}
        {isSold && (
          <div className={styles.leftColumnBlock}>
            <SimilarItemsStrip
              listingId={listing.id}
              category={listing.category}
              condition={listing.condition}
            />
          </div>
        )}

        <div className={styles.belowFold}>
          {/* About this listing */}
          {listing.description && (
            <section className={styles.contentSection}>
              <h2 className={styles.sectionTitle}>About this listing</h2>
              <ExpandableSection maxCollapsedLines={4}>
                <p className={styles.descriptionText}>{listing.description}</p>
              </ExpandableSection>
            </section>
          )}

          {/* Product specs */}
          <section className={styles.contentSection}>
            <h2 className={styles.sectionTitle}>Product specs</h2>
            <div className={styles.specsTable}>
              <div className={styles.specRow}>
                <span className={styles.specLabel}>Condition</span>
                <span className={styles.specValue}>
                  {conditionTier?.label ?? listing.condition}
                </span>
              </div>
              {listing.brand && (
                <div className={styles.specRow}>
                  <span className={styles.specLabel}>Brand</span>
                  <span className={styles.specValue}>{listing.brand}</span>
                </div>
              )}
              {listing.model && (
                <div className={styles.specRow}>
                  <span className={styles.specLabel}>Model</span>
                  <span className={styles.specValue}>{listing.model}</span>
                </div>
              )}
              {listing.category && (
                <div className={styles.specRow}>
                  <span className={styles.specLabel}>Category</span>
                  <span className={styles.specValue}>{getCategoryLabel(listing.category)}</span>
                </div>
              )}
              {/* Gear attributes for the category, after the fixed rows; empty ones are omitted. */}
              {attributeRows.map((row) => (
                <div key={row.key} className={styles.specRow}>
                  <span className={styles.specLabel}>{row.label}</span>
                  <span className={styles.specValue}>{row.value}</span>
                </div>
              ))}
              {fulfillment.pickup && (
                <div className={styles.specRow}>
                  <span className={styles.specLabel}>Local pickup</span>
                  <span className={styles.specValue}>
                    {pickupPlace ? `Yes, in ${pickupPlace}` : 'Yes'}
                  </span>
                </div>
              )}
              {listing.location_state && (
                <div className={styles.specRow}>
                  <span className={styles.specLabel}>Location</span>
                  <span className={styles.specValue}>
                    {listing.location_city ? `${listing.location_city}, ` : ''}
                    {listing.location_state}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Condition details accordion */}
          {conditionTier && (
            <section className={`${styles.contentSection} ${styles.accordionSection}`}>
              <CollapsibleCard title="Condition details" variant="flat" defaultExpanded>
                <p className={styles.descriptionText}>{conditionTier.description}</p>
              </CollapsibleCard>
            </section>
          )}

          {/* Report */}
          <FlagTrigger
            currentUserId={currentUserId}
            isOwnEntity={isOwnListing}
            targetType="listing"
            targetId={listing.id}
          />
        </div>
      </div>

      {/* Outside .belowFold: the strips span the page column rather than the 58% reading measure. */}
      {!isSold && (
        <SimilarItemsStrip
          listingId={listing.id}
          category={listing.category}
          condition={listing.condition}
        />
      )}
      {seller && (
        <MoreFromSellerStrip
          sellerId={listing.seller_id}
          seller={seller}
          shopId={listing.shop_id ?? undefined}
          excludeListingId={listing.id}
        />
      )}

      {/* Sticky purchase bar — mobile only, hidden for own member listings and shop context */}
      {!isSold && !isOwnListing && !isShopContext && buyScrolledAway && (
        <div className={styles.stickyBar}>
          <div className={styles.stickyPrice}>{formatPrice(listing.price_cents)}</div>
          <AddToCartButton
            listingId={listing.id}
            priceCents={listing.price_cents}
            currentUserId={currentUserId}
            sellerId={listing.seller_id}
            shopId={listing.shop_id}
            fullWidth={false}
            emphasis="primary"
          />
        </div>
      )}

      <OfferSheet
        isOpen={isOfferSheetOpen}
        onClose={() => setIsOfferSheetOpen(false)}
        listingId={listing.id}
        listingTitle={listing.title}
        listingPriceCents={listing.price_cents}
        sellerId={listing.seller_id}
        mode="create"
        onOfferCreated={({ thread_id }) => router.push(`/dashboard/messages/${thread_id}`)}
      />

      <PhotoViewer
        items={photos.map((photo, index) => ({
          id: photo.id,
          src: photo.image_url,
          alt: `${listing.title} — photo ${index + 1} of ${photos.length}`,
        }))}
        initialIndex={lightboxIndex}
        isOpen={isLightboxOpen}
        onClose={() => setIsLightboxOpen(false)}
        label={`Photo viewer: ${listing.title}`}
      />
    </Container>
  );
}
