'use client';

import { useSyncExternalStore } from 'react';
import {
  formatDate,
  formatDateTime,
  formatMonthYear,
  formatTime,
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
 * The server does not know the viewer's zone, so it paints the UTC form, and the browser's first
 * (hydrating) paint repeats it exactly; once mounted the component re-renders in the viewer's
 * zone. No hydration mismatch, and no `suppressHydrationWarning`. Pages rendered only in the
 * browser can call the formatters in `@/features/shared/utils/dates` directly.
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
  const text = render(value, format, style, mounted ? undefined : 'UTC');
  if (!text) return null;
  const date = value instanceof Date ? value : new Date(value as string | number);
  return (
    <time className={className} dateTime={date.toISOString()}>
      {prefix ? `${prefix} ${text}` : text}
    </time>
  );
}
