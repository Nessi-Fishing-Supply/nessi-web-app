'use client';

import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context';
import { getGuestCart } from '@/features/cart/utils/guest-cart';
import { useMergeGuestCart } from '@/features/cart/hooks/use-cart';
import { getCart } from '@/features/cart/services/cart';
import { linesSavedEarlier, mergeNotice } from '@/features/cart/utils/merge-outcome';
import useCartMergeStore from '@/features/cart/stores/cart-merge-store';
import { useToast } from '@/components/indicators/toast/context';

/**
 * Merges the guest cart into the account's cart on sign-in (mounted once, in `SessionEffects`).
 *
 * The merged cart is fetched before the merge is reported finished, so checkout — which waits on
 * `useCartMergeStore.merging` — never prices a cart from before the merge. If the account already
 * held lines the guest did not choose, the store records a notice and `returnToCart`, and checkout
 * sends the buyer back to the cart to see them rather than charging for them silently.
 */
export function useCartMerge(): void {
  const { user } = useAuth();
  const prevUserRef = useRef(user);
  const queryClient = useQueryClient();
  const { mutate: mergeGuestCart } = useMergeGuestCart();
  const { showToast } = useToast();

  useEffect(() => {
    const prevUser = prevUserRef.current;
    prevUserRef.current = user;

    if (prevUser !== null || user === null) return;

    const guestItems = getGuestCart();
    if (guestItems.length === 0) return;

    const guestCount = guestItems.length;
    const guestIds = guestItems.map((item) => item.listingId);
    const store = useCartMergeStore.getState();
    store.start();

    mergeGuestCart(guestItems, {
      onSuccess: async ({ merged }) => {
        let notice: string | null = null;
        try {
          const cart = await queryClient.fetchQuery({
            queryKey: ['cart', user.id],
            queryFn: getCart,
            staleTime: 0,
          });
          const saved = linesSavedEarlier(cart, guestIds);
          notice = saved.length > 0 ? mergeNotice(saved) : null;
        } catch {
          // The merge itself worked; the cart page will load the cart on its own.
        }
        // A checkout opened before sign-in priced the guest's cart, not this one.
        await queryClient.invalidateQueries({ queryKey: ['checkout', user.id] });
        useCartMergeStore.getState().finish({ notice });

        if (merged < guestCount) {
          const unavailable = guestCount - merged;
          showToast({
            type: merged > 0 ? 'success' : 'error',
            message: merged > 0 ? 'Some items didn’t carry over' : 'Cart items unavailable',
            description:
              merged > 0
                ? `${unavailable} item${unavailable === 1 ? ' is' : 's are'} no longer available.`
                : 'Items in your guest cart are no longer available.',
          });
        }
      },
      onError: () => {
        useCartMergeStore.getState().fail();
        showToast({
          message: 'Could not merge your guest cart',
          description: 'Please try adding items again.',
          type: 'error',
        });
      },
    });
  }, [user, mergeGuestCart, showToast, queryClient]);
}
