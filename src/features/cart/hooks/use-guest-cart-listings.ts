'use client';

import { useQuery } from '@tanstack/react-query';
import { clampCartQuantity } from '@/features/cart/utils/cart-quantity';
import type { CartItemWithListing, GuestCartItem } from '@/features/cart/types/cart';

async function fetchGuestCartListings(ids: string[]): Promise<CartItemWithListing[]> {
  if (ids.length === 0) return [];
  const res = await fetch(`/api/cart/guest?ids=${ids.join(',')}`);
  if (!res.ok) throw new Error('Failed to load cart');
  return res.json();
}

/**
 * Turns the guest cart's saved listing ids into the same rows the signed-in cart renders.
 *
 * The guest cart lives in localStorage and holds nothing but ids and the price at the time of
 * adding, so before this the cart page could only show a price and a "View listing" link per
 * item — no photograph, no title, no seller, no condition. Two saved items looked like two
 * anonymous numbers.
 *
 * Keyed on the ids themselves rather than on the array identity, so adding and removing refetches
 * and a re-render does not.
 */
export function useGuestCartListings(items: GuestCartItem[]) {
  const ids = items.map((item) => item.listingId);
  return useQuery({
    queryKey: ['cart', 'guest', ids],
    queryFn: async () => {
      const rows = await fetchGuestCartListings(ids);
      /* The price the shopper actually saw when they added it lives in localStorage, not on the
         server — a guest cart has no `cart_items` row to record it on. The route fills the field
         with the current price so the shape matches; the real value goes back on here, which is
         what lets `CartItemCard` flag a price that has moved since. Without this a guest is the
         only shopper who never learns their item got more expensive. */
      const addedAt = new Map(items.map((item) => [item.listingId, item.priceAtAdd]));
      const wanted = new Map(items.map((item) => [item.listingId, item.quantity]));
      return rows.map((row) => ({
        ...row,
        price_at_add: addedAt.get(row.listing_id) ?? row.price_at_add,
        // The browser stores how many the guest wanted; the listing says how many exist.
        quantity: clampCartQuantity(wanted.get(row.listing_id), row.listing.quantity),
      }));
    },
    enabled: ids.length > 0,
    // A guest cart's contents change only when this browser changes them.
    staleTime: 60_000,
  });
}
