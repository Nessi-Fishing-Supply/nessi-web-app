import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import { coverFocus, photoFocus, type PhotoFocus } from '@/features/listings/utils/photo-focus';
import { US_STATES } from '@/features/listings/config/us-states';
import { speciesLabel } from '@/features/members/types/onboarding';
import { countLabel, formatCount } from '@/features/shared/utils/format';

/**
 * Everything the storefront says that the shop did not type: its collections, its popular row,
 * where it ships from, what its listings offer, its facts and the owner's checklist.
 *
 * Phase 1 of the storefront adds no columns, so each of these is DERIVED from the shop row and its
 * active listings, and each one returns nothing (an empty list, null) when the data does not
 * support it. Nothing here invents a value: a section whose derivation is empty does not render.
 */

/** The listing fields these derivations read; `ListingWithPhotos` satisfies it. */
export type StorefrontListing = {
  id: string;
  category: string;
  watcher_count: number;
  created_at: string;
  published_at: string | null;
  cover_photo_url: string | null;
  cover_focal_x?: number | null;
  cover_focal_y?: number | null;
  local_pickup: boolean;
  location_city: string | null;
  location_state: string | null;
  shipping_paid_by: 'seller' | 'buyer' | 'split' | null;
  listing_photos: {
    image_url: string;
    thumbnail_url: string | null;
    focal_x?: number | null;
    focal_y?: number | null;
  }[];
};

/** One photograph as the storefront passes it around: both sizes, and where it is framed. */
export type StorefrontPhoto = {
  image: string;
  thumbnail: string | null;
  /** The focal point; absent when it is the center. */
  focus?: PhotoFocus;
};

/** The shop fields the facts and the checklist read; a `Shop` row satisfies it. */
export type StorefrontShop = {
  shop_name: string;
  description: string | null;
  avatar_url: string | null;
  hero_banner_url: string | null;
  average_rating: number | null;
  review_count: number | null;
  follower_count: number | null;
  total_transactions: number | null;
  created_at: string;
};

/** A collection row needs this many listings behind it, and so does the owner's checklist. */
export const STOREFRONT_MIN_LISTINGS = 4;
/** The most collection tiles one row holds. */
export const MAX_COLLECTIONS = 6;
/** The popular row is three large cards, and only a shop twice that size has a "most". */
export const POPULAR_ROW_SIZE = 3;
export const POPULAR_MIN_INVENTORY = 6;
/** The no-banner hero is a mosaic of this many listing photographs. */
export const MOSAIC_SIZE = 3;

const CATALOG_ORDER: string[] = LISTING_CATEGORIES.map((c) => c.value);
const categoryLabel = (value: string) =>
  LISTING_CATEGORIES.find((c) => c.value === value)?.label ?? value;

const listedAt = (l: StorefrontListing) => Date.parse(l.published_at ?? l.created_at);

/** Most watched first, newest breaking a tie. */
function byWatchers(a: StorefrontListing, b: StorefrontListing): number {
  return b.watcher_count - a.watcher_count || listedAt(b) - listedAt(a);
}

/** A listing's lead photograph: its first photo (with the stored thumbnail), else its cover. */
export function listingLeadPhoto(
  listing: Pick<
    StorefrontListing,
    'cover_photo_url' | 'cover_focal_x' | 'cover_focal_y' | 'listing_photos'
  >,
): StorefrontPhoto | null {
  const first = listing.listing_photos[0];
  if (first?.image_url) {
    return { image: first.image_url, thumbnail: first.thumbnail_url, focus: photoFocus(first) };
  }
  return listing.cover_photo_url
    ? { image: listing.cover_photo_url, thumbnail: null, focus: coverFocus(listing) }
    : null;
}

export type Collection = {
  category: string;
  label: string;
  count: number;
  /** The most-watched photographed listing in the category, or null when none has a photo. */
  photo: StorefrontPhoto | null;
};

/**
 * The shop's categories as collections, largest first. Empty unless the shop stocks two or more
 * categories AND has at least `STOREFRONT_MIN_LISTINGS` listings: below that the grid under it is
 * the whole shop, and two tiles of one item each would only repeat it.
 */
export function getCollections<T extends StorefrontListing>(listings: T[]): Collection[] {
  if (listings.length < STOREFRONT_MIN_LISTINGS) return [];

  const groups = new Map<string, T[]>();
  for (const listing of listings) {
    groups.set(listing.category, [...(groups.get(listing.category) ?? []), listing]);
  }
  if (groups.size < 2) return [];

  return [...groups.entries()]
    .sort(
      ([a, inA], [b, inB]) =>
        inB.length - inA.length || CATALOG_ORDER.indexOf(a) - CATALOG_ORDER.indexOf(b),
    )
    .slice(0, MAX_COLLECTIONS)
    .map(([category, items]) => {
      const lead = [...items].sort(byWatchers).find((item) => listingLeadPhoto(item));
      return {
        category,
        label: categoryLabel(category),
        count: items.length,
        photo: lead ? listingLeadPhoto(lead) : null,
      };
    });
}

/**
 * The shop's most-watched listings, for one row of large cards. Empty unless three listings are
 * actually being watched and the shop is big enough for three to be a selection.
 */
export function getPopularListings<T extends StorefrontListing>(listings: T[]): T[] {
  if (listings.length < POPULAR_MIN_INVENTORY) return [];
  const watched = listings.filter((l) => l.watcher_count > 0).sort(byWatchers);
  return watched.length >= POPULAR_ROW_SIZE ? watched.slice(0, POPULAR_ROW_SIZE) : [];
}

/** The photographs for the no-banner hero, most watched first. Empty when there are too few. */
export function getMosaicPhotos<T extends StorefrontListing>(listings: T[]): StorefrontPhoto[] {
  const photos = [...listings]
    .sort(byWatchers)
    .flatMap((listing) => listingLeadPhoto(listing) ?? []);
  return photos.length >= MOSAIC_SIZE ? photos.slice(0, MOSAIC_SIZE) : [];
}

const placeOf = (l: Pick<StorefrontListing, 'location_city' | 'location_state'>) =>
  l.location_city && l.location_state
    ? `${l.location_city}, ${l.location_state}`
    : (US_STATES.find((s) => s.value === l.location_state)?.label ?? null);

/** The value that appears most often, the earliest winning a tie. */
function mostCommon(values: string[]): { value: string; count: number } | null {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  let best: { value: string; count: number } | null = null;
  for (const [value, count] of counts) if (!best || count > best.count) best = { value, count };
  return best;
}

/**
 * Where the shop's gear is. Shops have no location column, so the honest answer is where its
 * listings say they ship from: the most common place among them, or null when none names one.
 */
export function getShipsFrom(listings: StorefrontListing[]): string | null {
  return mostCommon(listings.flatMap((l) => placeOf(l) ?? []))?.value ?? null;
}

export type BuyingFact = { id: 'ships-from' | 'free-shipping' | 'local-pickup'; text: string };

/** "on every item", "on 1 item", "on 3 of 8 items". */
function onItems(count: number, total: number): string {
  if (count === total) return total === 1 ? 'on its one item' : 'on every item';
  return `on ${formatCount(count)} of ${countLabel(total, 'item')}`;
}

/**
 * What this shop's listings say about shipping and pickup, as sentences. Each line counts real
 * listings; a line with nothing to count is left out, and a shop with no listings has none.
 */
export function getBuyingFacts(listings: StorefrontListing[]): BuyingFact[] {
  const total = listings.length;
  if (total === 0) return [];
  const facts: BuyingFact[] = [];

  const places = listings.flatMap((l) => placeOf(l) ?? []);
  const origin = mostCommon(places);
  if (origin) {
    facts.push({
      id: 'ships-from',
      text:
        origin.count === total
          ? `Everything ships from ${origin.value}.`
          : `Most items ship from ${origin.value}.`,
    });
  }

  const free = listings.filter((l) => l.shipping_paid_by === 'seller').length;
  if (free > 0) {
    facts.push({ id: 'free-shipping', text: `Free shipping ${onItems(free, total)}.` });
  }

  const pickup = listings.filter((l) => l.local_pickup);
  if (pickup.length > 0) {
    const where = [...new Set(pickup.flatMap((l) => placeOf(l) ?? []))];
    const place = where.length === 1 ? ` in ${where[0]}` : '';
    facts.push({
      id: 'local-pickup',
      text: `Offers local pickup${place} ${onItems(pickup.length, total)}.`,
    });
  }

  return facts;
}

export type StorefrontFact = {
  id: 'rating' | 'items' | 'sales' | 'followers' | 'joined';
  value: string;
  label: string;
};

/**
 * The facts bar: rating, items for sale, sales, followers, year joined. A fact with nothing to
 * say is omitted: no rating before the first review, no "0 sales", no "0 followers".
 */
export function getStorefrontFacts(shop: StorefrontShop, listingCount: number): StorefrontFact[] {
  const facts: StorefrontFact[] = [];
  const reviews = shop.review_count ?? 0;
  const sales = shop.total_transactions ?? 0;
  const followers = shop.follower_count ?? 0;
  const joined = new Date(shop.created_at).getUTCFullYear();

  if (
    reviews > 0 &&
    typeof shop.average_rating === 'number' &&
    Number.isFinite(shop.average_rating)
  ) {
    facts.push({
      id: 'rating',
      value: shop.average_rating.toFixed(1),
      label: countLabel(reviews, 'Review'),
    });
  }
  if (listingCount > 0) {
    facts.push({
      id: 'items',
      value: formatCount(listingCount),
      label: listingCount === 1 ? 'Item' : 'Items',
    });
  }
  if (sales > 0) {
    facts.push({ id: 'sales', value: formatCount(sales), label: sales === 1 ? 'Sale' : 'Sales' });
  }
  if (followers > 0) {
    facts.push({
      id: 'followers',
      value: formatCount(followers),
      label: followers === 1 ? 'Follower' : 'Followers',
    });
  }
  if (Number.isFinite(joined)) {
    facts.push({ id: 'joined', value: String(joined), label: 'Joined' });
  }
  return facts;
}

/** A category as it reads mid-sentence: "reels", "fishing line", "other gear". */
function categoryNoun(value: string): string {
  if (value === 'other') return 'other gear';
  if (value === 'line') return 'fishing line';
  return categoryLabel(value).toLowerCase();
}

/**
 * One honest sentence about what the shop sells, for a shop whose owner has written nothing:
 * "Osprey Tackle has 12 items for sale, mostly reels and flies." "Mostly" is only said when the
 * two largest categories really are half the shop or more.
 */
export function describeInventory(shopName: string, listings: StorefrontListing[]): string {
  const total = listings.length;
  if (total === 0) return `${shopName} has nothing listed right now.`;

  const counts = new Map<string, number>();
  for (const l of listings) counts.set(l.category, (counts.get(l.category) ?? 0) + 1);
  const ranked = [...counts.entries()].sort(
    ([a, inA], [b, inB]) => inB - inA || CATALOG_ORDER.indexOf(a) - CATALOG_ORDER.indexOf(b),
  );
  const items = `${shopName} has ${countLabel(total, 'item')} for sale`;
  const [first, second] = ranked;

  if (!second) return `${items}, all in ${categoryNoun(first[0])}.`;
  const pair = `${categoryNoun(first[0])} and ${categoryNoun(second[0])}`;
  if (ranked.length === 2) return `${items}: ${pair}.`;
  if ((first[1] + second[1]) * 2 >= total) return `${items}, mostly ${pair}.`;
  return `${items} across ${ranked.length} categories, including ${pair}.`;
}

/** The owner's facts for "Who Runs It", each one only when their profile has it. */
export function getOwnerFacts(owner: {
  home_state: string | null;
  years_fishing: number | null;
  primary_species: string[] | null;
}): string[] {
  const state = US_STATES.find((s) => s.value === owner.home_state)?.label ?? owner.home_state;
  const species = (owner.primary_species ?? []).map((s) => speciesLabel(s).toLowerCase());
  const list =
    species.length > 1
      ? `${species.slice(0, -1).join(', ')} and ${species[species.length - 1]}`
      : species[0];
  return [
    ...(state ? [`Based in ${state}`] : []),
    ...(owner.years_fishing && owner.years_fishing > 0
      ? [`${countLabel(owner.years_fishing, 'year')} fishing`]
      : []),
    ...(list ? [`Fishes for ${list}`] : []),
  ];
}

export type ChecklistItem = {
  id: 'logo' | 'banner' | 'description' | 'listings';
  done: boolean;
  /** The thing itself, as a noun: the button beside it carries the verb, so the two never repeat. */
  title: string;
  /** Why it matters, in a line a first-time seller can act on. */
  hint: string;
  /** Where it is fixed: Shop settings, or the listing wizard. */
  action: 'settings' | 'list';
  actionLabel: string;
};

/**
 * The owner's "Your Storefront" checklist: what a visitor's first screen is still missing. Only
 * things the owner can fix today are on it, so every row has somewhere to go (a tagline has no
 * field in Shop settings yet, so it is not listed).
 */
export function getStorefrontChecklist(
  shop: StorefrontShop,
  listingCount: number,
): ChecklistItem[] {
  const missing = Math.max(0, STOREFRONT_MIN_LISTINGS - listingCount);
  return [
    {
      id: 'logo',
      done: Boolean(shop.avatar_url),
      title: 'Shop Photo',
      hint: 'Your logo, or a photo of you at the bench. It sits beside your name everywhere on Nessi.',
      action: 'settings',
      actionLabel: 'Add a Photo',
    },
    {
      id: 'banner',
      done: Boolean(shop.hero_banner_url),
      title: 'Banner',
      hint: 'A wide photo across the top of this page: your water, your workshop, your gear laid out.',
      action: 'settings',
      actionLabel: 'Add a Banner',
    },
    {
      id: 'description',
      done: Boolean(shop.description?.trim()),
      title: 'Shop Description',
      hint: 'Two or three sentences: what you sell, where you are, and why a buyer can trust it.',
      action: 'settings',
      actionLabel: 'Write a Description',
    },
    {
      id: 'listings',
      done: missing === 0,
      title: `At Least ${STOREFRONT_MIN_LISTINGS} Items`,
      hint:
        missing === 0
          ? 'A full row of gear makes the shop look open.'
          : `${countLabel(missing, 'more item')} ${missing === 1 ? 'fills' : 'fill'} the first row, so the shop looks open.`,
      action: 'list',
      actionLabel: 'List an Item',
    },
  ];
}
