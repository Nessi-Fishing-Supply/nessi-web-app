import { get, post } from '@/libs/fetch';
import type { SearchFilters, SearchResultsPage } from '../types/search';
import { searchFiltersToParams } from './search-params';

const BASE_URL = '/api/listings';

function buildSearchQueryString(filters: SearchFilters): string {
  const str = searchFiltersToParams(filters).toString();
  return str ? `?${str}` : '';
}

export const searchListings = async (params: SearchFilters = {}): Promise<SearchResultsPage> =>
  get<SearchResultsPage>(`${BASE_URL}/search${buildSearchQueryString(params)}`);

// Lives in `autocomplete.ts` so the shell can import it without this file's filter configuration.
export { getAutocompleteSuggestions } from './autocomplete';

export const trackSearchSuggestion = async (term: string): Promise<void> => {
  try {
    await post<void>(`${BASE_URL}/search-suggestions`, { term });
  } catch {
    // Fire-and-forget — ignore failures
  }
};
