'use client';

import React, { useSyncExternalStore } from 'react';
import { HiClock, HiCalendar } from 'react-icons/hi';

import styles from './date-time-display.module.scss';

interface CommonProps {
  /**
   * The verb that gives the timestamp its meaning — "Listed", "Sold", "Blocked", "Member since",
   * "Offer expires in". There is deliberately no default: the design system's example copy
   * ("Listed 2 hours ago") is an example, not the only sentence this component can be in.
   */
  prefix?: string;
  /** Trailing words, e.g. "left" or "remaining". */
  suffix?: string;
  urgent?: boolean;
  className?: string;
}

interface RelativeProps extends CommonProps {
  format: 'relative' | 'countdown';
  date: Date | string;
}

interface AbsoluteProps extends CommonProps {
  format: 'absolute';
  date: Date | string;
  /** `full` → "March 14, 2026". `year` → "2023", for "Member since 2023". */
  precision?: 'full' | 'year';
}

interface ResponseTimeProps extends CommonProps {
  format: 'response-time';
  /**
   * A DURATION in hours — how long the member takes to reply. This variant never took a Date:
   * a point in time has no "how long", and reading `getHours()` off one yields the clock hour of
   * day, which is what this component used to do.
   */
  hours: number;
}

export type DateTimeDisplayProps = RelativeProps | AbsoluteProps | ResponseTimeProps;

/** Rendered when a countdown has run out. The prefix is suppressed — it leads into a duration. */
const EXPIRED_LABEL = 'Expired';

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

/** "just now", "2 hours ago", "3 days ago" — no verb. The caller supplies one via `prefix`. */
function formatRelative(date: Date, now: Date): string {
  const diffSecs = Math.floor((now.getTime() - date.getTime()) / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return 'just now';
  if (diffMins < 60) return `${plural(diffMins, 'minute')} ago`;
  if (diffHours < 24) return `${plural(diffHours, 'hour')} ago`;
  if (diffDays < 30) return `${plural(diffDays, 'day')} ago`;
  return `${plural(Math.floor(diffDays / 30), 'month')} ago`;
}

/**
 * Formatted in UTC on purpose. The server renders in UTC and the browser renders in the viewer's
 * zone, so a locale-local date is a hydration mismatch waiting for a timestamp near midnight.
 * Pinning UTC makes both paints agree; the cost is that a viewer far from UTC can see the previous
 * or next calendar day on an edge-of-day timestamp.
 */
function formatAbsolute(date: Date, precision: 'full' | 'year'): string {
  return precision === 'year'
    ? date.toLocaleDateString('en-US', { year: 'numeric', timeZone: 'UTC' })
    : date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      });
}

/** "4 hrs", "12 mins" — a bare duration, or `EXPIRED_LABEL` once it has elapsed. */
function formatCountdown(date: Date, now: Date): string {
  const diffMs = date.getTime() - now.getTime();
  if (diffMs <= 0) return EXPIRED_LABEL;

  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (diffHours > 0) return `${diffHours} hr${diffHours === 1 ? '' : 's'}`;
  return `${diffMins} min${diffMins === 1 ? '' : 's'}`;
}

/** "< 1 hr", "< 2 hrs", "< 3 days" — every branch composes with a "Responds in" prefix. */
function formatResponseTime(hours: number): string | null {
  if (!Number.isFinite(hours) || hours < 0) return null;
  if (hours <= 1) return '< 1 hr';
  if (hours < 24) return `< ${Math.ceil(hours)} hrs`;

  const days = Math.ceil(hours / 24);
  return `< ${days} day${days === 1 ? '' : 's'}`;
}

/** `useSyncExternalStore` needs a subscribe function; "has this mounted yet" never changes. */
function subscribeToNothing(): () => void {
  return () => {};
}

function join(prefix: string | undefined, core: string, suffix: string | undefined): string {
  return [prefix, core, suffix].filter(Boolean).join(' ');
}

const DateTimeDisplay: React.FC<DateTimeDisplayProps> = (props) => {
  const { format, prefix, suffix, urgent, className } = props;

  /**
   * `relative` and `countdown` read the wall clock, so the server's string and the browser's can
   * differ by a tick and React reports a hydration mismatch. First paint renders the absolute
   * date — identical on both sides, and still meaningful without JavaScript — and the relative
   * string is swapped in after mount. No `suppressHydrationWarning`: that hides the symptom.
   */
  const mounted = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

  const rootClassName = [styles.root, urgent ? styles.urgent : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  if (props.format === 'response-time') {
    const core = formatResponseTime(props.hours);
    if (core === null) return null;

    return (
      <time className={rootClassName} dateTime={`PT${props.hours}H`}>
        <HiClock className={styles.icon} aria-hidden="true" />
        <span>{join(prefix, core, suffix)}</span>
      </time>
    );
  }

  const parsed = toDate(props.date);
  if (Number.isNaN(parsed.getTime())) return null;

  const precision = props.format === 'absolute' ? (props.precision ?? 'full') : 'full';
  const absolute = formatAbsolute(parsed, precision);

  let core = absolute;
  if (mounted && format === 'relative') core = formatRelative(parsed, new Date());
  if (mounted && format === 'countdown') core = formatCountdown(parsed, new Date());

  const isExpired = core === EXPIRED_LABEL;
  const label = isExpired ? EXPIRED_LABEL : join(prefix, core, suffix);

  const Icon = format === 'absolute' ? HiCalendar : HiClock;

  return (
    <time
      className={rootClassName}
      dateTime={parsed.toISOString()}
      title={format === 'absolute' ? undefined : absolute}
    >
      <Icon className={styles.icon} aria-hidden="true" />
      <span>{label}</span>
    </time>
  );
};

export default DateTimeDisplay;
