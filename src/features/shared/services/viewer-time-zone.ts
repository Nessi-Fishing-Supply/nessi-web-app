import 'server-only';
import { cookies } from 'next/headers';
import { isValidTimeZone, TIME_ZONE_COOKIE } from '@/features/shared/utils/dates';

/**
 * The viewer's IANA time zone, from the cookie the head script sets, or null on a first visit.
 * Pass it to `ViewerTimeZoneProvider` so server-rendered dates match what the browser shows.
 */
export async function getViewerTimeZone(): Promise<string | null> {
  const raw = (await cookies()).get(TIME_ZONE_COOKIE)?.value;
  if (!raw) return null;
  let zone: string;
  try {
    zone = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return isValidTimeZone(zone) ? zone : null;
}
