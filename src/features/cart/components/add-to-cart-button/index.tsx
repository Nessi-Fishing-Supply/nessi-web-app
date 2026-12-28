'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import Button from '@/components/controls/button';
import { useAuth } from '@/features/auth/context';
import { useMemberAction } from '@/features/auth/hooks/use-member-action';
import { useToast } from '@/components/indicators/toast/context';
import { useAddToCart, useCart } from '@/features/cart/hooks/use-cart';
import { useGuestCart } from '@/features/cart/hooks/use-guest-cart';
import useContextStore from '@/features/context/stores/context-store';
import { earlyActionKey, useEarlyAction } from '@/features/shell/early-actions/use-early-action';
import type { CartItemWithListing } from '@/features/cart/types/cart';

import styles from './add-to-cart-button.module.scss';

const VIEW_CART_ACTION = { label: 'View Cart', href: '/cart' };
/** The cart API's message for a listing that is already in the cart (409). */
const ALREADY_IN_CART = 'Item already in cart';

interface AddToCartButtonProps {
  listingId: string;
  priceCents: number;
  currentUserId?: string | null;
  sellerId: string;
  shopId?: string | null;
  fullWidth?: boolean;
  /**
   * The button's weight in the surface around it. `secondary` (default) is the outlined form the
   * cart icon and the strips use; `primary` is the filled one.
   *
   * The listing page passes `primary`: it used to sit beneath a filled "Buy now" that was
   * `disabled` on every listing in the app, so the loudest control on the page did nothing and the
   * one that worked was drawn as the alternative. Buy now is gone and this is the buy action now.
   */
  emphasis?: 'primary' | 'secondary';
}

export default function AddToCartButton({
  listingId,
  priceCents,
  currentUserId,
  sellerId,
  shopId,
  fullWidth = true,
  emphasis = 'secondary',
}: AddToCartButtonProps) {
  const { user } = useAuth();
  const memberAction = useMemberAction();
  const { showToast } = useToast();
  const addToCart = useAddToCart();
  const cartQuery = useCart();
  const guestCart = useGuestCart();
  const activeContext = useContextStore.use.activeContext();

  // A successful add swaps this button for the "In your cart" link, which unmounts the button a
  // keyboard user just pressed. Hand focus to the link that replaces it, rather than <body>.
  const focusInCartLink = useRef(false);
  const inCartLinkRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (!focusInCartLink.current || !inCartLinkRef.current) return;
    focusInCartLink.current = false;
    const active = document.activeElement;
    if (!active || active === document.body) inCartLinkRef.current.focus();
  });

  // A tap made before the page was interactive is replayed once, through the same click handler
  // (src/features/shell/early-actions). Never in shop context or on the viewer's own listing,
  // where the button does not render; and the server refuses an item already in the cart, so a
  // replay can never add it twice.
  const cannotBuy =
    activeContext.type === 'shop' || (!!currentUserId && currentUserId === sellerId && !shopId);
  const early = useEarlyAction(earlyActionKey('add-to-cart', listingId), () => {
    if (!cannotBuy) handleClick();
  });

  // Shops cannot purchase — hide button in shop context
  if (activeContext.type === 'shop') {
    return null;
  }

  // Hide for own member listings, but allow purchasing from own shops
  if (currentUserId && currentUserId === sellerId && !shopId) {
    return null;
  }

  const isAuthenticatedInCart = !!cartQuery.data?.find(
    (item: CartItemWithListing) => item.listing_id === listingId,
  );
  const isGuestInCart = !user && guestCart.isInCart(listingId);
  const isAlreadyInCart = user ? isAuthenticatedInCart : isGuestInCart;

  if (isAlreadyInCart) {
    return (
      <Link href="/cart" className={styles.inCartLink} ref={inCartLinkRef}>
        In Your Cart · View Cart
      </Link>
    );
  }

  function handleAuthAdd() {
    addToCart.mutate(
      { listingId, addedFrom: 'listing_detail' },
      {
        onSuccess: () => {
          showToast({
            message: 'Added to Cart',
            description: 'Your item has been added to your cart.',
            type: 'success',
            action: VIEW_CART_ACTION,
          });
        },
        onError: (error: Error) => {
          focusInCartLink.current = false;
          // Already there (added on another device, or a tap replayed after the page was ready):
          // the shopper got what they asked for.
          if (error.message === ALREADY_IN_CART) {
            showToast({
              message: 'Already in Your Cart',
              description: 'It was added earlier, so nothing changed.',
              type: 'success',
              action: VIEW_CART_ACTION,
            });
            return;
          }
          showToast({
            message: error.message || 'Couldn’t add it to your cart',
            description: 'Check your connection and try again.',
            type: 'error',
          });
        },
      },
    );
  }

  function handleGuestAdd() {
    const result = guestCart.add({
      listingId,
      priceAtAdd: priceCents,
      addedAt: new Date().toISOString(),
      addedFrom: 'listing_detail',
    });

    if (result === 'added') {
      showToast({
        message: 'Added to Cart',
        description: 'Your item has been added to your cart.',
        type: 'success',
        action: VIEW_CART_ACTION,
      });
    } else if (result === 'full') {
      focusInCartLink.current = false;
      showToast({
        message: 'Cart is full (25 items)',
        description: 'Remove an item before adding more.',
        type: 'error',
      });
    }
    // 'duplicate' is handled silently since isAlreadyInCart check above catches it on re-render
  }

  // Before the session is known the tap waits: a signed-in member's item belongs in their account
  // cart, not the device's guest cart (useMemberAction).
  function handleClick() {
    early.discard();
    focusInCartLink.current = true;
    memberAction.run({ member: handleAuthAdd, guest: handleGuestAdd });
  }

  return (
    <div className={fullWidth ? styles.wrapper : styles.wrapperAuto}>
      <Button
        variant={emphasis === 'primary' ? 'primary' : 'secondary'}
        outline={emphasis !== 'primary'}
        fullWidth={fullWidth}
        loading={addToCart.isPending || memberAction.busy}
        onClick={handleClick}
        ariaLabel="Add to Cart"
        {...early.earlyActionProps}
      >
        Add to Cart
      </Button>
    </div>
  );
}
