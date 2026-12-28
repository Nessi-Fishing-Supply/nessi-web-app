'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import Button from '@/components/controls/button';
import BuyerProtection from '@/components/indicators/buyer-protection';
import { useToast } from '@/components/indicators/toast/context';
import FlagTrigger from '@/features/flags/components/flag-trigger';
import PhotoGallery from '@/features/listings/components/photo-gallery';
import StickyBuyBar from '@/features/listings/components/sticky-buy-bar';
import AddToCartButton from '@/features/cart/components/add-to-cart-button';
import WatchButton from '@/features/watchlist/components/watch-button';
import { useIncrementViewCount, useDuplicateListing } from '@/features/listings/hooks/use-listings';
import { coverFocus, photoFocus } from '@/features/listings/utils/photo-focus';
// The util's own module, not the feature barrel, which would bring the strip and its hooks along.
import { addRecentlyViewed } from '@/features/recently-viewed/utils/recently-viewed';
import { useMemberAction } from '@/features/auth/hooks/use-member-action';
import { useCreateThread } from '@/features/messaging/hooks/use-create-thread';
import useContextStore from '@/features/context/stores/context-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { useDeferredMount } from '@/features/shell/hooks/use-deferred-mount';
import { earlyActionKey, useEarlyAction } from '@/features/shell/early-actions/use-early-action';
import type { ListingWithPhotos, SellerIdentity } from '@/features/listings/types/listing';
import styles from './listing-detail.module.scss';

/*
 * The listing page's client islands (audit 3.4: the whole listing body was one 617-line client
 * component). `ListingDetail` is a Server Component that renders the title, price, specs,
 * description, seller strip, breadcrumb and condition details as HTML with no JavaScript of their
 * own; only what reacts to the viewer lives here: the gallery and its viewer, the buy / offer /
 * message actions with their sheets and the sticky bar, the save heart, and the report link.
 * Each takes the listing as plain props, so the markup and accessible names are unchanged.
 */

// Both open on a tap and are closed on every first paint, so their code is split out of the
// listing page's bundle and mounted once the browser is idle, or at once when opened (audit P-9).
const PhotoViewer = dynamic(() => import('@/components/layout/photo-viewer'), { ssr: false });
const OfferSheet = dynamic(() => import('@/features/messaging/components/offer-sheet'), {
  ssr: false,
});

/**
 * Who the viewer is to this listing, in the identity they act as. In shop context only that
 * shop's listings are "own"; in member context only member-owned listings (shop_id null). A
 * member viewing their own shop's listing is told to switch.
 */
export function useListingOwnership(listing: ListingWithPhotos, currentUserId: string | null) {
  const activeContext = useContextStore.use.activeContext();
  const isShopContext = activeContext.type === 'shop';
  const isOwnListing = isShopContext
    ? listing.shop_id === activeContext.shopId
    : currentUserId === listing.seller_id && !listing.shop_id;
  const isOwnShopListing =
    !isShopContext && currentUserId === listing.seller_id && !!listing.shop_id;
  return { isShopContext, isOwnListing, isOwnShopListing };
}

interface GalleryProps {
  listing: ListingWithPhotos;
  currentUserId: string | null;
}

/** Gallery, its full-screen viewer and the save heart; records the view once per listing. */
export function ListingGallery({ listing, currentUserId }: GalleryProps) {
  const { isOwnListing } = useListingOwnership(listing, currentUserId);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const viewerMounted = useDeferredMount(isLightboxOpen);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [returnPhoto, setReturnPhoto] = useState<{ index: number } | null>(null);
  const { mutate: incrementView } = useIncrementViewCount();
  const photos = listing.listing_photos ?? [];

  useEffect(() => {
    incrementView(listing.id);
    addRecentlyViewed(listing.id);
  }, [listing.id, incrementView]);

  return (
    <div className={styles.galleryWrapper}>
      <PhotoGallery
        photos={photos}
        title={listing.title}
        onPhotoTap={(index) => {
          setLightboxIndex(index);
          setIsLightboxOpen(true);
        }}
        isSold={listing.status === 'sold'}
        showPhoto={returnPhoto}
      />
      {!isOwnListing && (
        <div className={styles.watchButtonOverlay}>
          <WatchButton listingId={listing.id} listingTitle={listing.title} />
        </div>
      )}
      {/* Portalled into #modal-root, so where it sits in the tree changes nothing on screen. */}
      {viewerMounted ? (
        <PhotoViewer
          items={photos.map((photo, index) => ({
            id: photo.id,
            src: photo.image_url,
            alt: `${listing.title} — photo ${index + 1} of ${photos.length}`,
          }))}
          initialIndex={lightboxIndex}
          isOpen={isLightboxOpen}
          onClose={(index) => {
            setIsLightboxOpen(false);
            setReturnPhoto({ index });
          }}
          label={`Photo Viewer: ${listing.title}`}
        />
      ) : null}
    </div>
  );
}

interface ActionsProps {
  listing: ListingWithPhotos;
  seller: SellerIdentity | null;
  currentUserId: string | null;
  /** The viewer blocked this seller: offers and messages to them are closed, and the page says so. */
  offersUnavailable: boolean;
}

/**
 * What the viewer can do with the listing: buy, offer and message (or edit and duplicate their
 * own, or switch identity), the offer sheet, and the phone's purchase bar (`StickyBuyBar`, which
 * renders itself into `<body>` as floating chrome).
 */
export function ListingBuyActions({
  listing,
  seller,
  currentUserId,
  offersUnavailable,
}: ActionsProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const offerAction = useMemberAction();
  const messageAction = useMemberAction();
  const [isOfferSheetOpen, setIsOfferSheetOpen] = useState(false);
  const offerSheetMounted = useDeferredMount(isOfferSheetOpen);
  // Shown in place of the offer sheet when an offer could only fail (the viewer blocked the seller).
  const [offerNote, setOfferNote] = useState<string | null>(null);
  // The page's own primary action: Add to cart, or Edit listing for its seller. The phone's
  // purchase bar stands in for it whenever it is not fully on screen, so a buyer never sees two
  // Add to cart buttons at once and is never without one.
  const [primaryEl, setPrimaryEl] = useState<HTMLDivElement | null>(null);

  const duplicateMutation = useDuplicateListing();
  const { mutate: createThread, isPending: isThreadPending } = useCreateThread({
    onSuccess: (thread) => {
      router.push(`/dashboard/messages/${thread.id}`);
    },
    onError: () => {
      showToast({
        type: 'error',
        message: 'Couldn’t open the conversation',
        description: 'Try again.',
      });
    },
  });

  const { isShopContext, isOwnListing, isOwnShopListing } = useListingOwnership(
    listing,
    currentUserId,
  );
  const isSold = listing.status === 'sold';
  const ownShopName = isOwnShopListing && seller?.type === 'shop' ? seller.shop_name : null;
  const sellerDisplayName = seller
    ? seller.type === 'shop'
      ? seller.shop_name
      : `${seller.first_name} ${seller.last_name}`.trim()
    : null;

  function handleDuplicate() {
    duplicateMutation.mutate(listing.id, {
      onSuccess: (newDraft) => {
        showToast({
          type: 'success',
          message: 'Listing Duplicated as Draft',
          description: 'Add photos to publish.',
        });
        router.push(`/dashboard/listings/new?draftId=${newDraft.id}`);
      },
      onError: () =>
        showToast({
          type: 'error',
          message: 'Couldn’t duplicate',
          description: 'Try again.',
        }),
    });
  }

  function openInquiry(userId: string) {
    createThread({
      type: 'inquiry',
      participantIds: [userId, listing.seller_id],
      roles: ['buyer', 'seller'],
      listingId: listing.id,
    });
  }

  // Both wait for the session when it is not known yet: a signed-in member who taps before the
  // app has read their session must get the conversation or the offer sheet, never the sign-in
  // sheet (useMemberAction).
  // A tap made before the page was interactive is replayed once the island mounts, through the
  // same handler (src/features/shell/early-actions). Both only open something, so replay is safe.
  const offerEarly = useEarlyAction(earlyActionKey('make-offer', listing.id), handleMakeOffer);
  const messageEarly = useEarlyAction(
    earlyActionKey('message-seller', listing.id),
    handleMessageSeller,
  );

  function handleMessageSeller() {
    messageEarly.discard();
    messageAction.run({
      member: (userId) => openInquiry(userId),
      guest: () =>
        useAuthModalStore.getState().openLogin({
          reason: 'message-seller',
          subject: sellerDisplayName,
          continueWith: { kind: 'run', run: (userId) => openInquiry(userId) },
        }),
    });
  }

  function handleMakeOffer() {
    offerEarly.discard();
    offerAction.run({
      member: () => {
        if (offersUnavailable) {
          setOfferNote(
            "You blocked this seller, so you can't make offers or message them. Unblock them in Account settings to trade again.",
          );
          return;
        }
        setIsOfferSheetOpen(true);
      },
      guest: () =>
        useAuthModalStore.getState().openLogin({
          reason: 'make-offer',
          subject: listing.title,
          continueWith: { kind: 'run', run: () => setIsOfferSheetOpen(true) },
        }),
    });
  }

  return (
    <>
      {/* Action buttons */}
      {isSold ? (
        /* No "This listing has sold" box: the line above ("Sold · Dec 25, 2026") already says
           it, in the price's own place and size. Only the seller has something to do here. */
        isOwnListing && (
          <div className={styles.actionButtons}>
            <Button
              variant="secondary"
              outline
              fullWidth
              onClick={handleDuplicate}
              loading={duplicateMutation.isPending}
            >
              {duplicateMutation.isPending ? 'Duplicating...' : 'Duplicate as Draft'}
            </Button>
          </div>
        )
      ) : isOwnListing ? (
        <div className={styles.actionButtons}>
          {/* One interactive element: Button in its link mode. It used to be a link wrapping
              a <Button> of the same name — two tab stops, one action. */}
          <div ref={setPrimaryEl}>
            <Button href={`/dashboard/listings/${listing.id}/edit`} fullWidth>
              Edit Listing
            </Button>
          </div>
          <Button
            variant="secondary"
            outline
            fullWidth
            onClick={handleDuplicate}
            loading={duplicateMutation.isPending}
          >
            {duplicateMutation.isPending ? 'Duplicating...' : 'Duplicate as Draft'}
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
              ariaLabel="Switch Account"
              onClick={() => useShellStore.getState().openContextSheet()}
            >
              Switch
            </Button>
          </div>
          <div className={styles.actionButtons}>
            <div ref={setPrimaryEl}>
              <AddToCartButton
                listingId={listing.id}
                priceCents={listing.price_cents}
                currentUserId={currentUserId}
                sellerId={listing.seller_id}
                shopId={listing.shop_id}
                fullWidth
                emphasis="primary"
              />
            </div>
            <Button
              variant="secondary"
              fullWidth
              outline
              onClick={handleMakeOffer}
              loading={offerAction.busy}
              {...offerEarly.earlyActionProps}
              aria-describedby={offerNote ? 'listing-offer-note' : undefined}
            >
              Make an Offer
            </Button>
            {offerNote && (
              <p id="listing-offer-note" className={styles.offerNote} role="status">
                {offerNote}
              </p>
            )}
          </div>
          <div className={styles.protection}>
            <BuyerProtection />
          </div>
        </>
      ) : isShopContext ? (
        <div className={styles.shopContextNotice}>
          <span className={styles.shopContextText}>Switch to your member account to purchase</span>
          <Button
            variant="secondary"
            outline
            ariaLabel="Switch Account"
            onClick={() => useShellStore.getState().openContextSheet()}
          >
            Switch
          </Button>
        </div>
      ) : (
        <>
          <div className={styles.actionButtons}>
            {/* No "Buy Now". There was one, `disabled` on every listing in the app with
              aria-label "Buy Now — Coming Soon", drawn as the filled primary directly above a
              working Add to Cart that was drawn as the outlined alternative. The loudest
              control on the busiest page did nothing, and the one that worked looked like the
              alternative to it. Checkout runs through the cart; the cart button says so. */}
            <div ref={setPrimaryEl}>
              <AddToCartButton
                listingId={listing.id}
                priceCents={listing.price_cents}
                currentUserId={currentUserId}
                sellerId={listing.seller_id}
                shopId={listing.shop_id}
                fullWidth
                emphasis="primary"
              />
            </div>
            <Button
              variant="secondary"
              fullWidth
              outline
              onClick={handleMakeOffer}
              loading={offerAction.busy}
              {...offerEarly.earlyActionProps}
              aria-describedby={offerNote ? 'listing-offer-note' : undefined}
            >
              Make an Offer
            </Button>
            {offerNote && (
              <p id="listing-offer-note" className={styles.offerNote} role="status">
                {offerNote}
              </p>
            )}
            <button
              type="button"
              className={styles.messageLink}
              onClick={handleMessageSeller}
              disabled={isThreadPending}
              {...messageEarly.earlyActionProps}
              aria-busy={isThreadPending || messageAction.busy}
            >
              {isThreadPending ? 'Opening Chat...' : 'Message Seller'}
            </button>
          </div>
          <div className={styles.protection}>
            <BuyerProtection />
          </div>
        </>
      )}
      {/* The phone's purchase bar, wherever the page has a primary action: a buyer's Add to cart
          or the seller's Edit listing. Not on a sold listing, and not for a shop identity looking
          at someone else's listing (a shop cannot buy; the page offers Switch instead). */}
      {!isSold && (isOwnListing || !isShopContext) && (
        <StickyBuyBar
          anchor={primaryEl}
          listing={listing}
          currentUserId={currentUserId}
          mode={isOwnListing ? 'own' : 'buy'}
        />
      )}
      {offerSheetMounted ? (
        <OfferSheet
          isOpen={isOfferSheetOpen}
          onClose={() => setIsOfferSheetOpen(false)}
          listingId={listing.id}
          listingTitle={listing.title}
          listingPriceCents={listing.price_cents}
          // The cover photo; the sheet renders its thumbnail (`listingThumbnail`) beside the title.
          listingImageUrl={listing.cover_photo_url ?? listing.listing_photos?.[0]?.image_url}
          listingImageFocus={
            listing.cover_photo_url ? coverFocus(listing) : photoFocus(listing.listing_photos?.[0])
          }
          sellerId={listing.seller_id}
          mode="create"
          onOfferCreated={({ thread_id }) => router.push(`/dashboard/messages/${thread_id}`)}
        />
      ) : null}
    </>
  );
}

/** The report link: hidden on the viewer's own listing, in the identity they act as. */
export function ListingFlag({ listing, currentUserId }: GalleryProps) {
  const { isOwnListing } = useListingOwnership(listing, currentUserId);
  return (
    <FlagTrigger
      currentUserId={currentUserId}
      isOwnEntity={isOwnListing}
      targetType="listing"
      targetId={listing.id}
    />
  );
}
