import 'server-only';

import { cookies } from 'next/headers';
import { STATE_CENTROIDS } from '@/features/personalization/config/state-geo';
import {
  PREFERENCES_COOKIE,
  parsePreferencesCookie,
} from '@/features/personalization/utils/preferences';
import type { Preferences } from '@/features/personalization/types';

/**
 * The visitor's saved preferences, from the `nessi_prefs` cookie, validated. Null when there is no
 * cookie or it is anything but a well-formed one.
 *
 * Reading a cookie makes the calling route render per request. Call it only from a route that
 * already does (Home, search and category all read the session), and never put what it returns
 * into a shared cache: it is one visitor's.
 */
export async function getViewerPreferences(): Promise<Preferences | null> {
  const store = await cookies();
  return parsePreferencesCookie(store.get(PREFERENCES_COOKIE)?.value);
}

export type ViewerLocation = {
  /** Two-letter state or DC. */
  state: string;
  /**
   * Where to measure distance from. The visitor's own rough position (one decimal place) when
   * they shared it, otherwise the middle of the state they picked.
   */
  lat: number;
  lng: number;
  /** True when `lat`/`lng` are the visitor's shared position rather than a state centroid. */
  shared: boolean;
};

/**
 * Where the visitor is, as far as they have told us: for a "Near me" sort or a distance label.
 * Null when they have not said. Same caching rule as `getViewerPreferences`.
 */
export async function getViewerLocation(): Promise<ViewerLocation | null> {
  const preferences = await getViewerPreferences();
  if (!preferences?.state) return null;
  const position = preferences.near ?? STATE_CENTROIDS[preferences.state];
  if (!position) return null;
  return { state: preferences.state, ...position, shared: preferences.near !== null };
}
