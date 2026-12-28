import { US_STATES } from '@/features/listings/config/us-states';
import { countLabel, formatCount } from '@/features/shared/utils/format';

/** What the profile's facts row and meta line read from a member's row. */
export interface MemberFactsSource {
  is_seller: boolean | null;
  average_rating: number | null;
  review_count: number | null;
  total_transactions: number | null;
  follower_count: number | null;
  created_at: string;
  home_state: string | null;
  years_fishing: number | null;
  response_time_hours: number | null;
}

export type MemberFactId = 'rating' | 'items' | 'sales' | 'followers' | 'joined';

export interface MemberFact {
  id: MemberFactId;
  /** The figure: "4.7", "8", "2026". */
  value: string;
  /** What the figure counts, one or two words: "3 reviews", "Items", "Joined". */
  label: string;
}

/**
 * The public profile's facts row, in the storefront's vocabulary and order (rating, items, sales,
 * followers, joined). A fact is left out when there is nothing to count, so the row never shows
 * a zero that reads as a failing; a member who does not sell gets no selling facts. `showRating`
 * is false for a member who is reviewed through their shop.
 */
export function getMemberFacts(
  member: MemberFactsSource,
  listingCount: number,
  showRating: boolean,
): MemberFact[] {
  const facts: MemberFact[] = [];
  const isSeller = member.is_seller === true;
  const reviews = member.review_count ?? 0;
  const sales = member.total_transactions ?? 0;
  const followers = member.follower_count ?? 0;
  const joined = new Date(member.created_at).getUTCFullYear();

  if (
    isSeller &&
    showRating &&
    reviews > 0 &&
    typeof member.average_rating === 'number' &&
    Number.isFinite(member.average_rating)
  ) {
    facts.push({
      id: 'rating',
      value: member.average_rating.toFixed(1),
      label: countLabel(reviews, 'Review'),
    });
  }
  if (isSeller && listingCount > 0) {
    facts.push({
      id: 'items',
      value: formatCount(listingCount),
      label: listingCount === 1 ? 'Item' : 'Items',
    });
  }
  if (isSeller && sales > 0) {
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

export type MemberMetaId = 'place' | 'years' | 'replies';

export interface MemberMeta {
  id: MemberMetaId;
  text: string;
}

/**
 * The quiet line under the bio: where they are based (the state's name, not its code), how long
 * they have fished, and how fast they answer when they sell. Each one only when the row has it.
 */
export function getMemberMeta(member: MemberFactsSource): MemberMeta[] {
  const state = US_STATES.find((s) => s.value === member.home_state)?.label ?? member.home_state;
  return [
    ...(state ? [{ id: 'place' as const, text: `Based in ${state}` }] : []),
    ...(member.years_fishing && member.years_fishing > 0
      ? [{ id: 'years' as const, text: `${countLabel(member.years_fishing, 'year')} fishing` }]
      : []),
    ...(member.is_seller && member.response_time_hours != null && member.response_time_hours > 0
      ? [{ id: 'replies' as const, text: `Replies in about ${member.response_time_hours}h` }]
      : []),
  ];
}
