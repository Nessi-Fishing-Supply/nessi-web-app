'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { HiOutlineArrowLeft, HiOutlineShoppingCart, HiOutlineX } from 'react-icons/hi';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/context';
import AlsoLikedStrip from '@/features/listings/components/also-liked-strip';
import {
  useCart,
  useRemoveFromCart,
  useUpdateCartQuantity,
  useUpdateCartFulfillment,
  useClearCart,
  useValidateCart,
} from '@/features/cart/hooks/use-cart';
import { useGuestCart } from '@/features/cart/hooks/use-guest-cart';
import { useGuestCartListings } from '@/features/cart/hooks/use-guest-cart-listings';
import useContextStore from '@/features/context/stores/context-store';
import { groupCartBySeller, sellerKeyFor } from '@/features/cart/utils/group-cart';
import { calculateCartTotals } from '@/features/cart/utils/cart-totals';
import { getCheckoutBlocker } from '@/features/cart/utils/checkout-blocker';
import { heldLinesNotice, splitHeldLines } from '@/features/cart/utils/hold-state';
import { shippingLabel } from '@/features/cart/utils/shipping-label';
import { resolveFulfillment, type FulfillmentMethod } from '@/features/listings/utils/fulfillment';
import CheckoutButton from '@/features/cart/components/checkout-button';
import useCartMergeStore from '@/features/cart/stores/cart-merge-store';
import InlineBanner from '@/components/indicators/inline-banner';
import { RecentlyViewedStrip } from '@/features/recently-viewed';
import CartItemCard from '@/features/cart/components/cart-item-card';
import CartSummary from '@/features/cart/components/cart-summary';
import Button from '@/components/controls/button';
import Container from '@/components/layout/container';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import Skeleton, {
  SkeletonCircle,
  SkeletonGroup,
  SkeletonText,
} from '@/components/indicators/skeleton';
import { formatPriceExact } from '@/features/shared/utils/format';
import { formatMemberName, getMemberInitials } from '@/features/members/utils/format-name';
import type { SellerIdentity } from '@/features/listings/types/listing';
import type { CartItemWithListing, CartValidationResult } from '@/features/cart/types/cart';
import styles from './cart-page.module.scss';

function getShopInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0].charAt(0).toUpperCase();
  return `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase();
}

function SellerHeader({ seller }: { seller: SellerIdentity | null }) {
  if (!seller) return null;

  const isShop = seller.type === 'shop';
  const displayName = isShop
    ? seller.shop_name
    : formatMemberName(seller.first_name, seller.last_name);
  const initials = isShop
    ? getShopInitials(seller.shop_name)
    : getMemberInitials(seller.first_name, seller.last_name);
  const href = isShop ? `/shop/${seller.slug}` : `/member/${seller.slug}`;

  return (
    <div className={styles.sellerHeader}>
      <Link href={href} className={styles.sellerLink} aria-label={`View ${displayName}'s profile`}>
        <div className={styles.sellerAvatar}>
          {seller.avatar_url ? (
            <Image
              src={seller.avatar_url}
              alt={displayName}
              width={32}
              height={32}
              sizes="32px"
              style={{ objectFit: 'cover' }}
              className={styles.sellerAvatarImage}
            />
          ) : (
            <span className={styles.sellerAvatarFallback} aria-hidden="true">
              {initials}
            </span>
          )}
        </div>
        <span className={styles.sellerName}>{displayName}</span>
      </Link>
    </div>
  );
}

interface CartViewProps {
  items: CartItemWithListing[];
  isAuthenticated: boolean;
  onRemove: (item: CartItemWithListing) => void;
  onQuantityChange: (item: CartItemWithListing, quantity: number) => void;
  /** Ship or collect a line. Signed-in only: the choice is saved on the cart row for checkout. */
  onFulfillmentChange?: (item: CartItemWithListing, method: FulfillmentMethod) => void;
  onClear: () => void;
  isClearing?: boolean;
  removingId?: string;
}

/** Items by seller, then the order summary. The signed-in and guest carts render the same view. */
function CartView({
  items,
  isAuthenticated,
  onRemove,
  onQuantityChange,
  onFulfillmentChange,
  onClear,
  isClearing = false,
  removingId,
}: CartViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const groups = groupCartBySeller(items);
  // Lines another shopper is checking out with stay in the cart but are left out of checkout, so
  // every total here counts only what will be bought.
  const { buyable, held } = splitHeldLines(items);
  const totals = calculateCartTotals(
    buyable.map((item) => ({
      sellerKey: sellerKeyFor(item),
      priceCents: item.listing.price_cents,
      offerPriceCents: item.offer_price_cents ?? null,
      quantity: item.quantity,
      shippingPaidBy: item.listing.shipping_paid_by,
      shippingPriceCents: item.listing.shipping_price_cents,
      // The same resolution checkout uses, so a pickup line is $0 here and there.
      fulfillment: resolveFulfillment(item.listing, item.fulfillment_method),
    })),
  );
  const sellerTotals = new Map(totals.sellers.map((seller) => [seller.sellerKey, seller]));
  const itemCount = buyable.reduce((sum, item) => sum + item.quantity, 0);
  const blockedReason = getCheckoutBlocker(items);
  const heldNote = blockedReason ? null : heldLinesNotice(held.length);

  return (
    <>
      <div className={styles.layout}>
        <div className={styles.itemsColumn}>
          {groups.map((group) => {
            const seller = sellerTotals.get(group.key);
            return (
              <section key={group.key} className={styles.sellerGroup}>
                <SellerHeader seller={group.seller} />
                <div className={styles.sellerItems}>
                  {group.items.map((item) => (
                    <CartItemCard
                      key={item.id}
                      item={item}
                      onRemove={() => onRemove(item)}
                      onQuantityChange={(quantity) => onQuantityChange(item, quantity)}
                      onFulfillmentChange={
                        onFulfillmentChange
                          ? (method) => onFulfillmentChange(item, method)
                          : undefined
                      }
                      isRemoving={removingId === item.id}
                    />
                  ))}
                </div>
                {seller && (
                  <dl className={styles.sellerTotals}>
                    <div className={styles.sellerTotalsRow}>
                      <dt>Shipping</dt>
                      <dd>{shippingLabel(seller.shippingState, seller.shippingCents)}</dd>
                    </div>
                    <div className={`${styles.sellerTotalsRow} ${styles.sellerTotalsStrong}`}>
                      <dt>Subtotal</dt>
                      <dd>{formatPriceExact(seller.totalCents)}</dd>
                    </div>
                  </dl>
                )}
              </section>
            );
          })}

          <Link href="/search" className={styles.continueLink}>
            <HiOutlineArrowLeft aria-hidden="true" />
            Continue shopping
          </Link>
        </div>

        <div className={styles.summaryColumn}>
          <CartSummary
            itemCount={itemCount}
            totals={totals}
            isAuthenticated={isAuthenticated}
            blockedReason={blockedReason}
            checkoutNote={heldNote}
            onClearCart={() => setConfirmClear(true)}
            isClearing={isClearing}
          />
        </div>
      </div>

      {/* Clearing a multi-seller cart used to happen in one tap with no way back (SB-S6). */}
      <ConfirmationDialog
        isOpen={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          onClear();
        }}
        title="Clear your cart?"
        message={`This removes ${items.length === 1 ? 'the 1 item' : `all ${items.length} items`} from ${groups.length === 1 ? 'your cart' : `your cart, from ${groups.length} sellers`}. Saved items stay saved.`}
        confirmLabel="Clear cart"
        cancelLabel="Keep them"
        variant="destructive"
      />

      <div className={styles.stickyBar}>
        {heldNote && <p className={styles.stickyBarNote}>{heldNote}</p>}
        <div className={styles.stickyBarContent}>
          <div className={styles.stickyBarPrice}>
            <span className={styles.stickyBarLabel}>
              {totals.hasUnknownShipping ? 'Total so far' : 'Total'}
            </span>
            <span className={styles.stickyBarValue}>{formatPriceExact(totals.totalCents)}</span>
          </div>
          <CheckoutButton
            isAuthenticated={isAuthenticated}
            blockedReason={blockedReason}
            reasonId="cart-bar-checkout-reason"
          />
        </div>
      </div>
    </>
  );
}

export default function CartPage() {
  const router = useRouter();
  const activeContext = useContextStore.use.activeContext();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: cartItems, isLoading: cartLoading } = useCart();
  const {
    mutate: removeFromCart,
    isPending: isRemoving,
    variables: removingId,
  } = useRemoveFromCart();
  const { mutate: updateQuantity } = useUpdateCartQuantity();
  const { mutate: updateFulfillment } = useUpdateCartFulfillment();
  const { mutate: clearCart, isPending: isClearing } = useClearCart();
  const { mutate: validateCart } = useValidateCart();
  const guestCart = useGuestCart();
  // Unconditional: the guest branch below is a return, not a hook boundary.
  const guestListings = useGuestCartListings(guestCart.items);

  // What signing in added from the account's earlier saves (useCartMerge). Seen here, it is
  // spent: the next checkout goes straight through. The note stays until "Got it".
  const mergeNotice = useCartMergeStore.use.notice();
  useEffect(() => {
    useCartMergeStore.getState().consumeReturnToCart();
  }, [mergeNotice]);

  const [staleBannerItems, setStaleBannerItems] = useState<CartValidationResult['removed']>([]);
  const [showStaleBanner, setShowStaleBanner] = useState(false);
  const hasValidated = useRef(false);
  const cartListingIds = useMemo(
    () => (cartItems ?? []).map((item) => item.listing_id),
    [cartItems],
  );

  // Shops cannot purchase — redirect to home
  useEffect(() => {
    if (activeContext.type === 'shop') {
      router.replace('/');
    }
  }, [activeContext.type, router]);

  useEffect(() => {
    if (isAuthenticated && user && !hasValidated.current) {
      hasValidated.current = true;
      validateCart(undefined, {
        onSuccess: (result) => {
          if (result.removed.length > 0) {
            setStaleBannerItems(result.removed);
            setShowStaleBanner(true);
            result.removed.forEach((removedItem) => {
              removeFromCart(removedItem.item.id);
            });
          }
        },
      });
    }
  }, [isAuthenticated, user, validateCart, removeFromCart]);

  if (activeContext.type === 'shop') {
    return null;
  }

  if (authLoading || (isAuthenticated && cartLoading)) {
    return (
      <Container>
        <SkeletonGroup className={styles.page} label="Loading your cart">
          <span className={styles.skeletonTitle}>
            <Skeleton height="100%" />
          </span>
          <div className={styles.layout}>
            <div className={styles.itemsColumn}>
              <div className={styles.skeletonGroup}>
                <div className={styles.skeletonSellerHeader}>
                  <SkeletonCircle size={32} />
                  <SkeletonText width={120} />
                </div>
                <Skeleton height={96} />
                <Skeleton height={96} />
              </div>
              <div className={styles.skeletonGroup}>
                <div className={styles.skeletonSellerHeader}>
                  <SkeletonCircle size={32} />
                  <SkeletonText width={120} />
                </div>
                <Skeleton height={96} />
              </div>
            </div>
            <div className={styles.summaryColumn}>
              <Skeleton height={240} radius="lg" />
            </div>
          </div>
        </SkeletonGroup>
      </Container>
    );
  }

  // Guest cart view
  if (!isAuthenticated) {
    const { items: guestItems } = guestCart;

    if (guestItems.length === 0) {
      return (
        <Container className={styles.page}>
          <h1 className={styles.pageTitle}>Your cart</h1>
          <div className={styles.emptyState}>
            <HiOutlineShoppingCart className={styles.emptyIcon} aria-hidden="true" />
            <h2 className={styles.emptyHeading}>Your cart is empty</h2>
            <p className={styles.emptyText}>
              Nothing in it yet. New gear lands most days — the newest is on the front page.
            </p>
            <Link href="/search">
              <Button variant="primary">Browse gear</Button>
            </Link>
          </div>
          <RecentlyViewedStrip />
        </Container>
      );
    }

    /* The resolved listings, not the localStorage rows. A guest cart holds nothing but ids and the
       price at the time of adding; `useGuestCartListings` looks them up so a guest sees the same
       photograph, title and condition a signed-in shopper does. Anything that has sold since it was
       saved does not come back, which is the outcome the signed-in cart reaches through validation. */
    const resolved = guestListings.data ?? [];
    const goneCount = guestItems.length - resolved.length;

    return (
      <Container className={styles.page}>
        <h1 className={styles.pageTitle}>Your cart</h1>
        <div className={styles.guestNotice} role="status">
          <p>Your cart is saved here. Sign in to check out — it keeps what you have added.</p>
          <div className={styles.guestAction}>
            <CheckoutButton
              isAuthenticated={false}
              fullWidth
              reasonId="cart-guest-checkout-reason"
            />
          </div>
        </div>

        {guestListings.isLoading ? (
          <SkeletonGroup label="Loading your cart">
            <Skeleton height={96} />
            <Skeleton height={96} />
          </SkeletonGroup>
        ) : (
          <>
            {goneCount > 0 && (
              <p className={styles.guestGoneNotice} role="status">
                {goneCount === 1 ? 'One item is' : `${goneCount} items are`} no longer available and
                {goneCount === 1 ? ' has' : ' have'} been left out.
              </p>
            )}
            {resolved.length > 0 && (
              <CartView
                items={resolved}
                isAuthenticated={false}
                onRemove={(item) => guestCart.remove(item.listing_id)}
                onQuantityChange={(item, quantity) =>
                  guestCart.setQuantity(item.listing_id, quantity)
                }
                onClear={() => guestCart.clear()}
              />
            )}
          </>
        )}
      </Container>
    );
  }

  // Authenticated cart — empty state
  if (!cartItems || cartItems.length === 0) {
    return (
      <Container className={styles.page}>
        <h1 className={styles.pageTitle}>Your cart</h1>
        <div className={styles.emptyState}>
          <HiOutlineShoppingCart className={styles.emptyIcon} aria-hidden="true" />
          <h2 className={styles.emptyHeading}>Your cart is empty</h2>
          <p className={styles.emptyText}>
            Nothing in it yet. New gear lands most days — the newest is on the front page.
          </p>
          <Link href="/search">
            <Button variant="primary">Browse gear</Button>
          </Link>
        </div>
        <RecentlyViewedStrip />
      </Container>
    );
  }

  return (
    <Container className={styles.page}>
      <h1 className={styles.pageTitle}>Your cart</h1>

      {mergeNotice && (
        <div className={styles.mergeNotice}>
          <InlineBanner
            variant="info"
            title="Your saved cart is back"
            description={mergeNotice}
            action={{
              label: 'Got it',
              onClick: () => useCartMergeStore.getState().dismissNotice(),
            }}
          />
        </div>
      )}

      {showStaleBanner && staleBannerItems.length > 0 && (
        <div className={styles.staleBanner} role="status" aria-live="polite">
          <div className={styles.staleBannerContent}>
            <p>
              <strong>
                {staleBannerItems.length}{' '}
                {staleBannerItems.length === 1 ? 'item was' : 'items were'} removed
              </strong>{' '}
              because {staleBannerItems.length === 1 ? 'it is' : 'they are'} no longer available.
            </p>
            <ul className={styles.staleBannerReasons}>
              {staleBannerItems.map((removed, i) => (
                <li key={i}>
                  {removed.item.listing?.title ?? 'Unknown item'} —{' '}
                  {removed.reason === 'sold'
                    ? 'Sold'
                    : removed.reason === 'deactivated'
                      ? 'Deactivated by seller'
                      : 'No longer available'}
                </li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            className={styles.staleBannerDismiss}
            onClick={() => setShowStaleBanner(false)}
            aria-label="Dismiss notification"
          >
            <HiOutlineX aria-hidden="true" />
          </button>
        </div>
      )}

      <CartView
        items={cartItems}
        isAuthenticated
        onRemove={(item) => removeFromCart(item.id)}
        onQuantityChange={(item, quantity) => updateQuantity({ cartItemId: item.id, quantity })}
        onFulfillmentChange={(item, method) =>
          updateFulfillment({ cartItemId: item.id, fulfillmentMethod: method })
        }
        onClear={() => clearCart()}
        isClearing={isClearing}
        removingId={isRemoving ? removingId : undefined}
      />

      {user && (
        <div className={styles.recommendations}>
          <AlsoLikedStrip userId={user.id} excludeListingIds={cartListingIds} />
        </div>
      )}
    </Container>
  );
}
