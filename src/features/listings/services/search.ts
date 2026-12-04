import { get, post } from '@/libs/fetch';
import type { SearchFilters, AutocompleteSuggestion } from '../types/search';
import type { PaginatedListings } from './listing';
import { searchFiltersToParams } from './search-params';

const BASE_URL = '/api/listings';

function buildSearchQueryString(filters: SearchFilters): string {
  const str = searchFiltersToParams(filters).toString();
  return str ? `?${str}` : '';
}

export const searchListings = async (params: SearchFilters = {}): Promise<PaginatedListings> =>
  get<PaginatedListings>(`${BASE_URL}/search${buildSearchQueryString(params)}`);

export const getAutocompleteSuggestions = async (q: string): Promise<AutocompleteSuggestion[]> =>
  get<AutocompleteSuggestion[]>(`${BASE_URL}/autocomplete?q=${encodeURIComponent(q)}`);

export const trackSearchSuggestion = async (term: string): Promise<void> => {
  try {
    await post<void>(`${BASE_URL}/search-suggestions`, { term });
  } catch {
    // Fire-and-forget — ignore failures
  }
};
