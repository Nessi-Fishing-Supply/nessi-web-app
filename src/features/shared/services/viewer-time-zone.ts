import 'server-only';
import { cookies, headers } from 'next/headers';
import { isValidTimeZone, TIME_ZONE_COOKIE } from '@/features/shared/utils/dates';

/** The zone Vercel's edge guesses from the visitor's IP; absent locally and off Vercel. */
const IP_TIME_ZONE_HEADER = 'x-vercel-ip-timezone';

function zoneFromCookie(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const zone = decodeURIComponent(raw);
    return isValidTimeZone(zone) ? zone : null;
  } catch {
    return null;
  }
}

/**
 * The viewer's IANA time zone: the cookie the head script sets, else (a first-ever visit) the
 * zone Vercel guesses from the IP, else UTC. Pass it to `ViewerTimeZoneProvider` so server-rendered
 * dates match what the browser shows; the IP guess makes a first visit stable for most people.
 *
 * Every caller already reads cookies, so it is already dynamic; reading the header changes
 * nothing about how a page renders. Never call this from a static page.
 */
export async function getViewerTimeZone(): Promise<string> {
  const fromCookie = zoneFromCookie((await cookies()).get(TIME_ZONE_COOKIE)?.value);
  if (fromCookie) return fromCookie;
  const guess = (await headers()).get(IP_TIME_ZONE_HEADER);
  return isValidTimeZone(guess) ? guess : 'UTC';
}
