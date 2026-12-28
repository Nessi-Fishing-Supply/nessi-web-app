import { get } from '@/libs/fetch';
import type { AutocompleteSuggestion } from '../types/search';

/*
 * In a module of its own, apart from `search.ts`, because the top bar's search field calls it on
 * every page. `search.ts` builds result URLs through `search-params.ts`, which reads the facet
 * definitions and every category's attribute schema; imported from there, about 4 KB (gzip) of
 * Browse's filter configuration rode along in the JavaScript every route loads first.
 */
export const getAutocompleteSuggestions = async (q: string): Promise<AutocompleteSuggestion[]> =>
  get<AutocompleteSuggestion[]>(`/api/listings/autocomplete?q=${encodeURIComponent(q)}`);
