import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import type { ListingCategory } from '@/features/listings/types/listing';
import type { SearchCorrection } from '@/features/listings/types/search';

/**
 * One word of a query as `suggest_search_terms` returns it: `suggestion` is the nearest term the
 * marketplace has for sale, and equals `word` when the word needed nothing. `category` is set
 * when the suggestion is a category's own name ("reels").
 */
export interface SuggestedTerm {
  ordinal: number;
  word: string;
  suggestion: string;
  distance: number;
  category: string | null;
}

/** PostgREST's "no such function": the database has not had the typo-tolerance migration yet. */
const FUNCTION_NOT_FOUND = 'PGRST202';

function toCategory(value: string | null): ListingCategory | undefined {
  return LISTING_CATEGORIES.find((entry) => entry.value === value)?.value;
}

/**
 * The corrected query, or `null` when no word changed.
 *
 * The rules that decide what a word may become (how many mistakes a word of a given length is
 * allowed, what counts as the marketplace's vocabulary) live in the SQL function; this only puts
 * its answer back together. The category is passed on only when the whole corrected query is that
 * category's name: for "shimano reels" the results are the point, not the Reels category.
 */
export function composeCorrection(typed: string, terms: SuggestedTerm[]): SearchCorrection | null {
  if (!terms.some((term) => term.distance > 0 && term.suggestion !== term.word)) return null;

  const ordered = [...terms].sort((a, b) => a.ordinal - b.ordinal);
  const query = ordered.map((term) => term.suggestion).join(' ');
  const original = typed.trim();
  if (!query || query.toLowerCase() === original.toLowerCase()) return null;

  const category = ordered.length === 1 ? toCategory(ordered[0].category) : undefined;
  return { query, original, ...(category && { category }) };
}

/**
 * Asks the database what the shopper most likely meant: each word of `q` corrected to the
 * nearest term active listings contain (`suggest_search_terms`, migration
 * `20261228000000_search_typo_tolerance.sql`). One round trip.
 *
 * Never throws: a failed lookup means "no correction", and the search stays the empty result it
 * already was.
 */
export async function suggestSearchCorrection(
  supabase: SupabaseClient<Database>,
  q: string,
): Promise<SearchCorrection | null> {
  try {
    const { data, error } = await supabase.rpc('suggest_search_terms', { q });
    if (error) {
      if (error.code !== FUNCTION_NOT_FOUND) console.error('Search correction error:', error);
      return null;
    }
    return composeCorrection(q, data ?? []);
  } catch (error) {
    console.error('Search correction error:', error);
    return null;
  }
}
