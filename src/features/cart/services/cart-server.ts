import { createClient } from '@/libs/supabase/server';
import { getAgreedOffers } from '@/features/checkout/services/agreed-offers-server';
import { createAdminClient } from '@/libs/supabase/admin';
import type {
  CartItem,
  CartItemWithListing,
  CartValidationResult,
  GuestCartItem,
} from '@/features/cart/types/cart';
import type { SellerIdentity } from '@/features/listings/types/listing';
import { blockedListingIdsForBuyer } from '@/features/blocks/services/trade-access-server';
import { checkCartQuantity, clampCartQuantity } from '@/features/cart/utils/cart-quantity';
import { checkFulfillmentChoice } from '@/features/cart/utils/fulfillment-choice';
import { cartHoldFor, isOnSaleForCart, type HoldRow } from '@/features/cart/utils/hold-state';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CART_SIZE = 25;
const EXPIRY_DAYS = 30;

// ---------- Read operations ----------

/**
 * Marks each line's checkout hold (`own`, `other` or null). Holds are read with the service role
 * because RLS shows a member only their own, and the cart must know about everyone's — but only
 * the own/other verdict leaves the server, never who the other shopper is.
 */
async function attachHolds<T extends { listing_id: string }>(
  items: T[],
  viewerId: string | null,
): Promise<(T & { hold: ReturnType<typeof cartHoldFor> })[]> {
  const ids = [...new Set(items.map((item) => item.listing_id))];
  const holds = new Map<string, HoldRow>();
  if (ids.length > 0) {
    const { data, error } = await createAdminClient()
      .from('reservations')
      .select('listing_id, reserved_by, reserved_until')
      .in('listing_id', ids);
    if (error) console.error('[cart] could not read holds:', error.message);
    for (const row of data ?? []) holds.set(row.listing_id, row);
  }
  const now = new Date();
  return items.map((item) => ({
    ...item,
    hold: cartHoldFor(holds.get(item.listing_id), viewerId, now),
  }));
}

/**
 * Resolves the seller behind each cart row.
 *
 * Extracted from `getCartServer` so the guest cart can render the same rows as the signed-in one.
 * Before this, a guest saw only a price and a "View listing" link per item — no photograph, no
 * title, no seller — because the guest cart stores nothing but listing ids in localStorage and
 * nothing ever looked them up.
 *
 * Two batched queries regardless of cart size: one for shops, one for members.
 */
async function attachSellers(
  supabase: Awaited<ReturnType<typeof createClient>>,
  items: Omit<CartItemWithListing, 'seller'>[],
): Promise<CartItemWithListing[]> {
  const shopIds = [...new Set(items.map((i) => i.listing?.shop_id).filter(Boolean) as string[])];
  const sellerIds = [
    ...new Set(
      items
        .map((i) => (i.listing?.shop_id ? null : i.listing?.seller_id))
        .filter(Boolean) as string[],
    ),
  ];

  const shopMap = new Map<
    string,
    {
      shop_name: string;
      avatar_url: string | null;
      slug: string;
      created_at: string;
      is_verified: boolean;
    } & { id: string }
  >();
  if (shopIds.length > 0) {
    const { data: shops } = await supabase
      .from('shops')
      .select('id, shop_name, avatar_url, slug, created_at, is_verified')
      .in('id', shopIds)
      .is('deleted_at', null);
    for (const shop of shops ?? []) {
      shopMap.set(shop.id, shop);
    }
  }

  const memberMap = new Map<
    string,
    {
      first_name: string;
      last_name: string;
      avatar_url: string | null;
      slug: string;
      created_at: string;
      is_seller: boolean;
    } & { id: string }
  >();
  if (sellerIds.length > 0) {
    const { data: members } = await supabase
      .from('members')
      .select('id, first_name, last_name, avatar_url, slug, created_at, is_seller')
      .in('id', sellerIds);
    for (const member of members ?? []) {
      memberMap.set(member.id, member);
    }
  }

  return items.map((item) => {
    let seller: SellerIdentity | null = null;

    if (item.listing?.shop_id) {
      const shop = shopMap.get(item.listing.shop_id);
      if (shop) {
        seller = {
          type: 'shop',
          shop_name: shop.shop_name,
          avatar_url: shop.avatar_url,
          slug: shop.slug,
          created_at: shop.created_at,
          is_verified: shop.is_verified,
        };
      }
    }

    if (!seller && item.listing?.seller_id) {
      const member = memberMap.get(item.listing.seller_id);
      if (member) {
        seller = {
          type: 'member',
          first_name: member.first_name,
          last_name: member.last_name,
          avatar_url: member.avatar_url,
          slug: member.slug,
          created_at: member.created_at,
          is_seller: member.is_seller,
        };
      }
    }

    return { ...item, seller } as CartItemWithListing;
  });
}

/**
 * The guest cart, resolved into the same rows the signed-in cart renders.
 *
 * `listingIds` come from the browser's localStorage and are therefore untrusted: they are filtered
 * to well-formed UUIDs and capped at the same MAX_CART_SIZE as a real cart before any query runs.
 *
 * Only listings on sale come back (`active`, or `reserved` in someone's checkout, shown as held).
 * A guest whose saved item has since sold simply does not see that row — the same outcome the
 * signed-in cart reaches through its validation pass, and better than showing a row that cannot
 * be bought.
 */
export async function getGuestCartServer(listingIds: string[]): Promise<CartItemWithListing[]> {
  const ids = [...new Set(listingIds.filter((id) => UUID_REGEX.test(id)))].slice(0, MAX_CART_SIZE);
  if (ids.length === 0) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('listings')
    .select(
      'id, title, price_cents, cover_photo_url, cover_focal_x, cover_focal_y, status, seller_id, member_id, shop_id, condition, quantity, shipping_paid_by, shipping_price_cents, local_pickup, location_city, location_state, listing_photos(*)',
    )
    .in('id', ids)
    // A listing in someone's checkout is still for sale; the line shows it as held.
    .in('status', ['active', 'reserved'])
    .is('deleted_at', null);

  if (error) {
    throw new Error(`Couldn’t fetch guest cart: ${error.message}`);
  }

  /* A guest cart has no `cart_items` rows, so there is no id to carry. The listing id stands in:
     it is unique within a cart, which is all the React key and the remove handler need. */
  const rows = (data ?? []).map((listing) => {
    const { id, ...rest } = listing;
    return {
      id,
      listing_id: id,
      user_id: '',
      price_at_add: rest.price_cents,
      added_at: new Date().toISOString(),
      added_from: null,
      quantity: 1,
      fulfillment_method: null,
      listing: rest,
    };
  }) as unknown as Omit<CartItemWithListing, 'seller'>[];

  const withSellers = await attachHolds(await attachSellers(supabase, rows), null);
  // localStorage order is the order the guest added things in; preserve it.
  const order = new Map(ids.map((id, index) => [id, index]));
  return withSellers.sort(
    (a, b) => (order.get(a.listing_id) ?? 0) - (order.get(b.listing_id) ?? 0),
  );
}

export async function getCartServer(userId: string): Promise<CartItemWithListing[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('cart_items')
    .select(
      '*, listing:listings(title, price_cents, cover_photo_url, cover_focal_x, cover_focal_y, status, seller_id, member_id, shop_id, condition, quantity, shipping_paid_by, shipping_price_cents, local_pickup, location_city, location_state, listing_photos(*))',
    )
    .eq('user_id', userId)
    .order('added_at', { ascending: false });

  if (error) {
    throw new Error(`Couldn’t fetch cart: ${error.message}`);
  }

  const items = (data ?? []) as Omit<CartItemWithListing, 'seller'>[];

  // An accepted offer prices one unit of its line, exactly as checkout will (agreed-offers-server).
  // The cart still renders if this lookup fails; checkout re-reads the offer and is the authority.
  const agreed = await getAgreedOffers(
    supabase as never,
    userId,
    items.map((item) => item.listing_id),
  ).catch(() => new Map<string, never>());
  const withOffers = items.map((item) => {
    const offer = agreed.get(item.listing_id);
    const price = item.listing?.price_cents;
    return {
      ...item,
      offer_price_cents:
        offer && price != null && offer.amountCents < price ? offer.amountCents : null,
    };
  });

  return attachHolds(await attachSellers(supabase, withOffers), userId);
}

export async function getCartCountServer(userId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from('cart_items')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Couldn’t fetch cart count: ${error.message}`);
  }

  return count ?? 0;
}

// ---------- Write operations ----------

export async function addToCartServer(
  userId: string,
  listingId: string,
  _priceCents: number,
  addedFrom?: string,
  quantity: number = 1,
): Promise<CartItem> {
  const supabase = await createClient();

  // 1. Fetch listing — must exist and be active
  const { data: listing, error: listingError } = await supabase
    .from('listings')
    .select('id, price_cents, status, seller_id, shop_id, quantity')
    .eq('id', listingId)
    .is('deleted_at', null)
    .single();

  if (listingError || !listing) {
    throw new Error('Listing not found or no longer active');
  }

  if (listing.status !== 'active') {
    throw new Error('Listing not found or no longer active');
  }

  const quantityCheck = checkCartQuantity(quantity, listing.quantity);
  if (!quantityCheck.ok) {
    throw new Error(quantityCheck.reason);
  }

  // 2. A block either way between the buyer and the seller (a shop's owner) ends trade. The
  // message names no one.
  if ((await blockedListingIdsForBuyer(userId, [listing])).has(listing.id)) {
    throw new Error('Listing not available to you');
  }

  // 3. Cannot add own member listing (shop listings are purchasable by the shop owner)
  if (listing.seller_id === userId && !listing.shop_id) {
    throw new Error('Cannot add your own listing to cart');
  }

  // 4. Check for duplicate (better error than DB unique constraint)
  const { data: existing } = await supabase
    .from('cart_items')
    .select('id')
    .eq('user_id', userId)
    .eq('listing_id', listingId)
    .maybeSingle();

  if (existing) {
    throw new Error('Item already in cart');
  }

  // 5. Cart size cap
  const currentCount = await getCartCountServer(userId);
  if (currentCount >= MAX_CART_SIZE) {
    throw new Error('Cart is full (maximum 25 items)');
  }

  // 6. Insert with price snapshotted from DB (ignore client-provided price)
  const { data: inserted, error: insertError } = await supabase
    .from('cart_items')
    .insert({
      user_id: userId,
      listing_id: listingId,
      price_at_add: listing.price_cents,
      added_from: addedFrom ?? null,
      quantity,
    })
    .select()
    .single();

  if (insertError || !inserted) {
    throw new Error(`Couldn’t add item to cart: ${insertError?.message}`);
  }

  return inserted as CartItem;
}

/**
 * Sets how many units of a listing a cart line holds. The ceiling is the listing's own
 * `quantity`, read from the database here, never from the client.
 */
export async function updateCartQuantityServer(
  userId: string,
  cartItemId: string,
  quantity: unknown,
): Promise<CartItem> {
  const supabase = await createClient();

  const { data: item } = await supabase
    .from('cart_items')
    .select('id, listing:listings(quantity, status)')
    .eq('id', cartItemId)
    .eq('user_id', userId)
    .maybeSingle();

  const listing = item?.listing as { quantity: number; status: string } | null | undefined;
  if (!item || !listing) {
    throw new Error('Cart item not found');
  }

  const check = checkCartQuantity(quantity, listing.quantity);
  if (!check.ok) {
    throw new Error(check.reason);
  }

  const { data, error } = await supabase
    .from('cart_items')
    .update({ quantity: quantity as number })
    .eq('id', cartItemId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error || !data) {
    throw new Error('Cart item not found');
  }

  return data as CartItem;
}

/**
 * Sets how a cart line reaches the buyer — shipped or collected in person — when its listing offers
 * both. The listing's offer is read from the database here; checkout re-resolves it on start.
 */
export async function updateCartFulfillmentServer(
  userId: string,
  cartItemId: string,
  choice: unknown,
): Promise<CartItem> {
  const supabase = await createClient();

  const { data: item } = await supabase
    .from('cart_items')
    .select('id, listing:listings(shipping_paid_by, local_pickup)')
    .eq('id', cartItemId)
    .eq('user_id', userId)
    .maybeSingle();

  const listing = item?.listing as
    | { shipping_paid_by: string | null; local_pickup: boolean }
    | null
    | undefined;
  if (!item || !listing) {
    throw new Error('Cart item not found');
  }

  const check = checkFulfillmentChoice(listing, choice);
  if (!check.ok) {
    throw new Error(`Fulfillment: ${check.reason}`);
  }

  const { data, error } = await supabase
    .from('cart_items')
    .update({ fulfillment_method: check.value })
    .eq('id', cartItemId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error || !data) {
    throw new Error('Cart item not found');
  }

  return data as CartItem;
}

/** Removes one line and says which listing it was, so the caller can let go of a checkout hold. */
export async function removeFromCartServer(
  userId: string,
  cartItemId: string,
): Promise<{ listingId: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('cart_items')
    .delete()
    .eq('id', cartItemId)
    .eq('user_id', userId)
    .select('id, listing_id')
    .single();

  if (error || !data) {
    throw new Error('Cart item not found');
  }

  return { listingId: data.listing_id };
}

export async function clearCartServer(userId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from('cart_items').delete().eq('user_id', userId);

  if (error) {
    throw new Error(`Couldn’t clear cart: ${error.message}`);
  }
}

export async function refreshExpiryServer(userId: string, cartItemId: string): Promise<CartItem> {
  const supabase = await createClient();
  const newExpiry = new Date(Date.now() + EXPIRY_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from('cart_items')
    .update({ expires_at: newExpiry })
    .eq('id', cartItemId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error || !data) {
    throw new Error('Cart item not found');
  }

  return data as CartItem;
}

// ---------- Validation & merge ----------

export async function validateCartServer(userId: string): Promise<CartValidationResult> {
  const items = await getCartServer(userId);

  const result: CartValidationResult = {
    valid: [],
    removed: [],
    priceChanged: [],
  };

  // A block either way with the seller (a shop's owner) ends trade: one query for all lines. The
  // line is reported as no longer available — never who blocked whom.
  const blockedListingIds = await blockedListingIdsForBuyer(
    userId,
    items.flatMap((i) =>
      i.listing
        ? [{ id: i.listing_id, seller_id: i.listing.seller_id, shop_id: i.listing.shop_id ?? null }]
        : [],
    ),
  );

  for (const item of items) {
    const { listing } = item;

    if (!listing) {
      result.removed.push({ item, reason: 'deleted' });
      continue;
    }

    if (blockedListingIds.has(item.listing_id)) {
      result.removed.push({ item, reason: 'unavailable' });
      continue;
    }

    if (listing.status === 'sold') {
      result.removed.push({ item, reason: 'sold' });
      continue;
    }

    // `reserved` is a checkout hold, not a departure: the line stays (as the shopper's own, or as
    // temporarily held — `getCheckoutBlocker` names it). Only off-sale listings are removed.
    if (!isOnSaleForCart(listing.status)) {
      result.removed.push({ item, reason: 'deactivated' });
      continue;
    }

    if (item.price_at_add !== listing.price_cents) {
      result.priceChanged.push({
        item,
        oldPrice: item.price_at_add,
        newPrice: listing.price_cents,
      });
      continue;
    }

    result.valid.push(item);
  }

  return result;
}

export async function mergeGuestCartServer(
  userId: string,
  guestItems: GuestCartItem[],
): Promise<number> {
  const supabase = await createClient();
  let mergedCount = 0;

  // Get current cart count to enforce cap across the merge
  let currentCount = await getCartCountServer(userId);

  for (const guestItem of guestItems) {
    // Validate UUID format
    if (!UUID_REGEX.test(guestItem.listingId)) {
      continue;
    }

    // Enforce cart cap
    if (currentCount >= MAX_CART_SIZE) {
      break;
    }

    // Fetch listing from DB — ignore guest-provided price
    const { data: listing } = await supabase
      .from('listings')
      .select('id, price_cents, status, seller_id, shop_id, quantity')
      .eq('id', guestItem.listingId)
      .is('deleted_at', null)
      .single();

    // A listing held in someone's checkout is still for sale; the merged line shows it as held.
    if (!listing || !isOnSaleForCart(listing.status)) {
      continue;
    }

    // Skip own listings
    if (listing.seller_id === userId) {
      continue;
    }

    // A block either way with the seller: dropped, like any line that is no longer available.
    if ((await blockedListingIdsForBuyer(userId, [listing])).has(listing.id)) {
      continue;
    }

    // Skip duplicates
    const { data: existing } = await supabase
      .from('cart_items')
      .select('id')
      .eq('user_id', userId)
      .eq('listing_id', guestItem.listingId)
      .maybeSingle();

    if (existing) {
      continue;
    }

    // Insert with DB-snapshotted price
    const { error: insertError } = await supabase.from('cart_items').insert({
      user_id: userId,
      listing_id: guestItem.listingId,
      price_at_add: listing.price_cents,
      added_from: guestItem.addedFrom ?? null,
      quantity: clampCartQuantity(guestItem.quantity, listing.quantity),
    });

    if (!insertError) {
      mergedCount++;
      currentCount++;
    }
  }

  return mergedCount;
}
