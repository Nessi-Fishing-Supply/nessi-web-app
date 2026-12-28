'use client';

import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import {
  formatDate,
  formatDateTime,
  formatMonthYear,
  formatTime,
  isValidTimeZone,
  type DateInput,
  type DateStyle,
} from '@/features/shared/utils/dates';

export type LocalDateFormat = 'date' | 'dateTime' | 'time' | 'monthYear';

interface LocalDateProps {
  value: DateInput;
  format?: LocalDateFormat;
  /**
   * For `date`: `short` "Dec 2", `medium` "Dec 2, 2026" (default), `long` "December 2, 2026".
   * For `monthYear`: `long` "December 2026", otherwise "Dec 2026".
   */
  style?: DateStyle;
  /** Words before the date, inside the same text: "Listed", "Member since". */
  prefix?: string;
  className?: string;
}

const ViewerTimeZoneContext = createContext<string | null>(null);

/**
 * The viewer's zone as the server knows it (the `nessi-tz` cookie the head script sets; see
 * `getViewerTimeZone`). A server-rendered page wraps its body in this so every `<LocalDate>` inside
 * paints the viewer's own day on the server, and hydration has nothing to change.
 */
export function ViewerTimeZoneProvider({
  zone,
  children,
}: {
  zone: string | null | undefined;
  children: ReactNode;
}) {
  return (
    <ViewerTimeZoneContext.Provider value={isValidTimeZone(zone) ? zone : null}>
      {children}
    </ViewerTimeZoneContext.Provider>
  );
}

function subscribeToNothing(): () => void {
  return () => {};
}

function render(value: DateInput, format: LocalDateFormat, style: DateStyle, timeZone?: string) {
  switch (format) {
    case 'dateTime':
      return formatDateTime(value, { timeZone });
    case 'time':
      return formatTime(value, { timeZone });
    case 'monthYear':
      return formatMonthYear(value, { style: style === 'long' ? 'long' : 'short', timeZone });
    default:
      return formatDate(value, { style, timeZone });
  }
}

/**
 * A date on a server-rendered page, in the viewer's own time zone.
 *
 * The server paints the zone a `ViewerTimeZoneProvider` above it names (the viewer's own, from the
 * cookie the head script sets), and the browser's first (hydrating) paint repeats it exactly.
 * Once mounted the component renders in the browser's zone, which is the same zone, so the text
 * never changes while someone reads it ("Listed Nov 20" used to become "Nov 19" after hydration).
 * A first-ever visit, before the cookie exists, paints Vercel's IP-based zone guess (UTC off
 * Vercel) and adjusts once only when that guess is wrong. No
 * hydration mismatch, and no `suppressHydrationWarning`. Pages rendered only in the browser can
 * call the formatters in `@/features/shared/utils/dates` directly.
 */
export default function LocalDate({
  value,
  format = 'date',
  style = 'medium',
  prefix,
  className,
}: LocalDateProps) {
  const mounted = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const serverZone = useContext(ViewerTimeZoneContext) ?? 'UTC';
  const text = render(value, format, style, mounted ? undefined : serverZone);
  if (!text) return null;
  const date = value instanceof Date ? value : new Date(value as string | number);
  return (
    <time className={className} dateTime={date.toISOString()}>
      {prefix ? `${prefix} ${text}` : text}
    </time>
  );
}
