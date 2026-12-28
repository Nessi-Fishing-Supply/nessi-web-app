import type { DashboardStatusTab } from '@/features/listings/constants/status';
import type { ListingWithPhotos, SellerListing } from '@/features/listings/types/listing';
import { formatTime } from '@/features/shared/utils/dates';

/**
 * The seller's listings manager, as logic: which tab a row belongs to, search, sort, what a row
 * needs from its seller, and what a draft still lacks before it can be published.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Listed this long with nobody watching, a listing is worth a second look. */
const STALE_AFTER_DAYS = 30;

/** The title a draft saved before it had one is stored under. It is not a title. */
export const UNTITLED_DRAFT_TITLE = 'Untitled Draft';

/**
 * Whether a stored title is that stand-in. Compared without case: drafts saved before the site's
 * labels moved to Title Case carry "Untitled draft", and they are no more titled than new ones.
 */
export function isUntitledDraftTitle(title: string | null | undefined): boolean {
  return (title ?? '').trim().toLowerCase() === UNTITLED_DRAFT_TITLE.toLowerCase();
}

export type SellerListingSort = 'newest' | 'price_high' | 'price_low' | 'watched' | 'attention';

export const SELLER_LISTING_SORTS: { value: SellerListingSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_high', label: 'Price: High to Low' },
  { value: 'price_low', label: 'Price: Low to High' },
  { value: 'watched', label: 'Most Watched' },
  { value: 'attention', label: 'Needs Attention' },
];

/** A buyer's checkout hold is live: the listing is `reserved` and the hold has not ended. */
export function isOnHold(listing: SellerListing, now: Date = new Date()): boolean {
  return (
    listing.status === 'reserved' &&
    !!listing.hold_until &&
    new Date(listing.hold_until).getTime() > now.getTime()
  );
}

/** "3:42 PM" — when a hold ends, in the viewer's own clock unless a zone is given (tests). */
export function formatHoldTime(iso: string, timeZone?: string): string {
  return formatTime(iso, { timeZone });
}

/**
 * The tab a listing is counted under. A hold is a buyer paying for an active listing, so it stays
 * Active; a `reserved` row whose hold lapsed is on sale again and is Active too.
 */
function tabOf(listing: SellerListing): DashboardStatusTab | null {
  switch (listing.status) {
    case 'active':
    case 'reserved':
      return 'active';
    case 'draft':
    case 'sold':
    case 'archived':
      return listing.status;
    default:
      return null;
  }
}

function inTab(listing: SellerListing, tab: DashboardStatusTab): boolean {
  const own = tabOf(listing);
  if (own === null) return false;
  return tab === 'all' || own === tab;
}

export function sellerTabCount(listings: SellerListing[], tab: DashboardStatusTab): number {
  return listings.filter((l) => inTab(l, tab)).length;
}

export function filterSellerListings(
  listings: SellerListing[],
  { tab, query }: { tab: DashboardStatusTab; query: string },
): SellerListing[] {
  const needle = query.trim().toLowerCase();
  return listings.filter(
    (l) => inTab(l, tab) && (!needle || (l.title ?? '').toLowerCase().includes(needle)),
  );
}

function listedAt(listing: ListingWithPhotos): number {
  return new Date(listing.published_at ?? listing.created_at).getTime();
}

function daysListed(listing: ListingWithPhotos, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - listedAt(listing)) / DAY_MS));
}

/**
 * Why a listing wants its seller, or null. Shown on the row under "Needs attention", and the
 * order that sort uses: an unfinished draft first, then a live listing that is not selling.
 */
export function attentionReason(listing: SellerListing, now: Date = new Date()): string | null {
  if (listing.status === 'draft') return 'Unfinished draft';
  if (listing.status !== 'active') return null;
  const photoCount = listing.listing_photos?.length ?? 0;
  if (photoCount < 2) return `Only ${photoCount} photo${photoCount === 1 ? '' : 's'}`;
  const days = daysListed(listing, now);
  if (days >= STALE_AFTER_DAYS && listing.watcher_count === 0) {
    return `No watchers after ${days} days`;
  }
  return null;
}

function attentionRank(listing: SellerListing, now: Date): number {
  if (listing.status === 'draft') return 0;
  if (attentionReason(listing, now)) return 1;
  if (listing.status === 'archived') return 2;
  return 3;
}

export function sortSellerListings(
  listings: SellerListing[],
  sort: SellerListingSort,
  now: Date = new Date(),
): SellerListing[] {
  const newest = (a: SellerListing, b: SellerListing) => listedAt(b) - listedAt(a);
  const compare: Record<SellerListingSort, (a: SellerListing, b: SellerListing) => number> = {
    newest,
    price_high: (a, b) => b.price_cents - a.price_cents || newest(a, b),
    price_low: (a, b) => a.price_cents - b.price_cents || newest(a, b),
    watched: (a, b) => b.watcher_count - a.watcher_count || newest(a, b),
    attention: (a, b) => attentionRank(a, now) - attentionRank(b, now) || newest(a, b),
  };
  return [...listings].sort(compare[sort]);
}

export type DraftGap = 'photos' | 'title' | 'description' | 'price' | 'shipping' | 'pickup area';

export interface DraftProgress {
  /** What is still missing, in the wizard's step order. */
  missing: DraftGap[];
  /** The wizard step (1-6) to resume on: the first unfinished one, else Review. */
  resumeStep: number;
  isComplete: boolean;
}

/**
 * What a saved draft still needs before it can be published — the same minimums the wizard's
 * step schemas enforce (`validations/listing.ts`) — and the step to resume it on.
 */
export function draftProgress(listing: ListingWithPhotos): DraftProgress {
  const gaps: { gap: DraftGap; step: number }[] = [];
  const title = (listing.title ?? '').trim();
  const description = (listing.description ?? '').trim();
  const hasPickupArea = !!listing.location_city?.trim() && !!listing.location_state;

  if ((listing.listing_photos?.length ?? 0) < 2) gaps.push({ gap: 'photos', step: 1 });
  if (title.length < 10 || isUntitledDraftTitle(title)) gaps.push({ gap: 'title', step: 3 });
  if (description.length < 20) gaps.push({ gap: 'description', step: 3 });
  if ((listing.price_cents ?? 0) < 100) gaps.push({ gap: 'price', step: 4 });

  if (listing.shipping_paid_by == null) {
    if (!listing.local_pickup) gaps.push({ gap: 'shipping', step: 4 });
    else if (!hasPickupArea) gaps.push({ gap: 'pickup area', step: 4 });
  } else {
    const needsRate = listing.shipping_paid_by === 'buyer' && !(listing.shipping_price_cents! > 0);
    if (needsRate || !(listing.weight_oz! > 0)) gaps.push({ gap: 'shipping', step: 5 });
    if (listing.local_pickup && !hasPickupArea) gaps.push({ gap: 'pickup area', step: 5 });
  }

  return {
    missing: gaps.map((g) => g.gap),
    resumeStep: gaps.length > 0 ? Math.min(...gaps.map((g) => g.step)) : 6,
    isComplete: gaps.length === 0,
  };
}

/** "photos, title and price" */
export function joinGaps(gaps: readonly string[]): string {
  if (gaps.length <= 1) return gaps.join('');
  return `${gaps.slice(0, -1).join(', ')} and ${gaps[gaps.length - 1]}`;
}
