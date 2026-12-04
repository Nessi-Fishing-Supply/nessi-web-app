/**
 * Every date and time shown to a person, in one place and one voice. Each format renders in the
 * viewer's own time zone by default; `timeZone` pins one (tests, and the server's first paint of
 * a server-rendered page — see `<LocalDate>` in `@/components/indicators/local-date`).
 *
 * Before this module the listing page printed its "Listed" date in UTC (Dec 3) while orders
 * printed the same evening as Dec 2: each surface had its own formatter.
 *
 * The named formats:
 * - `formatDate`      "Dec 2, 2026" · style `short` "Dec 2" · style `long` "December 2, 2026"
 * - `formatMonthYear` "Dec 2026" · style `long` "December 2026" (on Nessi since, reviews)
 * - `formatTime`      "8:30 PM"
 * - `formatDateTime`  "Dec 2, 2026, 8:30 PM"
 * - `formatRelative`  "just now", "2 hours ago", "3 days ago", then the date
 * - `formatCountdown` "3h 59m", "20m", or "" once it has run out
 */

export type DateInput = string | number | Date | null | undefined;

/** The cookie the head script sets to the browser's IANA zone, read by server-rendered pages. */
export const TIME_ZONE_COOKIE = 'nessi-tz';

/** True for an IANA zone this platform can format in ("America/Chicago"). */
export function isValidTimeZone(zone: string | null | undefined): zone is string {
  if (!zone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

type ZoneOption = { timeZone?: string };

const LOCALE = 'en-US';

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const DATE_STYLES = {
  short: { month: 'short', day: 'numeric' },
  medium: { month: 'short', day: 'numeric', year: 'numeric' },
  long: { month: 'long', day: 'numeric', year: 'numeric' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

export type DateStyle = keyof typeof DATE_STYLES;

export function formatDate(
  value: DateInput,
  { style = 'medium', timeZone }: ZoneOption & { style?: DateStyle } = {},
): string {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleDateString(LOCALE, { ...DATE_STYLES[style], timeZone });
}

export function formatMonthYear(
  value: DateInput,
  { style = 'short', timeZone }: ZoneOption & { style?: 'short' | 'long' } = {},
): string {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleDateString(LOCALE, { month: style, year: 'numeric', timeZone });
}

export function formatTime(value: DateInput, { timeZone }: ZoneOption = {}): string {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit', timeZone });
}

export function formatDateTime(value: DateInput, { timeZone }: ZoneOption = {}): string {
  const date = toDate(value);
  if (!date) return '';
  return `${formatDate(date, { timeZone })}, ${formatTime(date, { timeZone })}`;
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

/** How long ago, in words, up to four weeks; the date after that. */
export function formatRelative(
  value: DateInput,
  { now = new Date(), timeZone }: ZoneOption & { now?: Date } = {},
): string {
  const date = toDate(value);
  if (!date) return '';
  const secs = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (secs < 60) return 'just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${plural(mins, 'minute')} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${plural(hours, 'hour')} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${plural(days, 'day')} ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${plural(weeks, 'week')} ago`;
  return formatDate(date, { timeZone });
}

/** Time left until `value`: "3h 59m", "20m"; empty once it has passed. */
export function formatCountdown(
  value: DateInput,
  { now = new Date() }: { now?: Date } = {},
): string {
  const date = toDate(value);
  if (!date) return '';
  const ms = date.getTime() - now.getTime();
  if (ms <= 0) return '';
  const hours = Math.floor(ms / 3_600_000);
  const mins = Math.floor((ms % 3_600_000) / 60_000);
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}
