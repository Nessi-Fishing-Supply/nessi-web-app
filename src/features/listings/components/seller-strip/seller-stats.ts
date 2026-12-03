import { countLabel } from '@/features/shared/utils/format';

type SellerStatsInput = {
  average_rating?: number | string | null;
  review_count?: number | null;
  total_transactions?: number | null;
  location?: string | null;
  created_at: string;
};

export type SellerStats = {
  rating: { average: number; count: number } | null;
  salesLabel: string | null;
  location: string | null;
  memberSince: string | null;
  /**
   * "New seller": no completed sale and no review yet. Never beside a rating or a sales count —
   * an account's age says nothing a buyer can use once the seller has a record.
   */
  isNew: boolean;
};

/**
 * The facts a buyer reads to decide whether to trust a seller. A stat that is null or zero is
 * dropped rather than shown as "0 reviews" — an empty number reads as a warning about a seller
 * who is simply new.
 */
export function getSellerStats(input: SellerStatsInput): SellerStats {
  const average = input.average_rating == null ? NaN : Number(input.average_rating);
  const count = input.review_count ?? 0;
  const sales = input.total_transactions ?? 0;
  const year = new Date(input.created_at).getFullYear();

  return {
    rating: count > 0 && Number.isFinite(average) ? { average, count } : null,
    salesLabel: sales > 0 ? `${countLabel(sales, 'sale')}` : null,
    location: input.location?.trim() ? input.location.trim() : null,
    memberSince: Number.isFinite(year) ? `Member since ${year}` : null,
    isNew: sales === 0 && count === 0,
  };
}
