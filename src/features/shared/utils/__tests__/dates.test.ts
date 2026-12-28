import { describe, expect, it } from 'vitest';
import {
  formatCountdown,
  formatDate,
  formatDateTime,
  formatMonthYear,
  formatRelative,
  formatTime,
} from '../dates';

// 02:30 UTC on Dec 3 is still the evening of Dec 2 in every US zone.
const LATE_EVENING_US = '2026-12-03T02:30:00Z';
const CHICAGO = 'America/Chicago';
const LA = 'America/Los_Angeles';

describe('formatDate', () => {
  it('renders the calendar day in the viewer’s zone, not UTC', () => {
    expect(formatDate(LATE_EVENING_US, { timeZone: CHICAGO })).toBe('Dec 2, 2026');
    expect(formatDate(LATE_EVENING_US, { timeZone: 'UTC' })).toBe('Dec 3, 2026');
  });

  it('has a short form without the year and a long form with the month spelled out', () => {
    expect(formatDate(LATE_EVENING_US, { style: 'short', timeZone: LA })).toBe('Dec 2');
    expect(formatDate(LATE_EVENING_US, { style: 'long', timeZone: LA })).toBe('December 2, 2026');
  });

  it('uses the zone the process runs in when none is given', () => {
    // Vitest runs with TZ unset or set; either way the default must equal the explicit local zone.
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(formatDate(LATE_EVENING_US)).toBe(formatDate(LATE_EVENING_US, { timeZone: local }));
  });

  it('answers empty text for a missing or unreadable value', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate('not a date')).toBe('');
  });
});

describe('formatMonthYear, formatTime and formatDateTime', () => {
  it('follow the viewer’s zone', () => {
    expect(formatMonthYear('2026-12-01T03:00:00Z', { timeZone: CHICAGO })).toBe('Nov 2026');
    expect(formatTime(LATE_EVENING_US, { timeZone: CHICAGO })).toBe('8:30 PM');
    expect(formatDateTime(LATE_EVENING_US, { timeZone: CHICAGO })).toBe('Dec 2, 2026, 8:30 PM');
  });
});

describe('formatRelative', () => {
  const now = new Date('2026-12-02T12:00:00Z');
  it('words recent times, and falls back to the date past a few weeks', () => {
    expect(formatRelative('2026-12-02T11:59:30Z', { now })).toBe('just now');
    expect(formatRelative('2026-12-02T11:00:00Z', { now })).toBe('1 hour ago');
    expect(formatRelative('2026-11-30T12:00:00Z', { now })).toBe('2 days ago');
    expect(formatRelative('2026-10-01T12:00:00Z', { now, timeZone: CHICAGO })).toBe('Oct 1, 2026');
  });
});

describe('formatCountdown', () => {
  const now = new Date('2026-12-02T12:00:00Z');
  it('counts hours and minutes down, and says when it has run out', () => {
    expect(formatCountdown('2026-12-02T15:59:00Z', { now })).toBe('3h 59m');
    expect(formatCountdown('2026-12-02T12:20:00Z', { now })).toBe('20m');
    expect(formatCountdown('2026-12-02T11:00:00Z', { now })).toBe('');
  });
});
