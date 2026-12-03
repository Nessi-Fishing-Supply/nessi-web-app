/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { cleanup, render, screen } from '@testing-library/react';
import LocalDate from '../index';

// 02:30 UTC on Dec 3 is the evening of Dec 2 in Chicago.
const LATE_EVENING_US = '2026-12-03T02:30:00Z';

describe('LocalDate', () => {
  const originalTz = process.env.TZ;
  beforeEach(() => {
    process.env.TZ = 'America/Chicago';
  });
  afterEach(() => {
    process.env.TZ = originalTz;
    cleanup();
  });

  it('paints the server a stable UTC day, so the first browser paint matches it', () => {
    const html = renderToString(<LocalDate value={LATE_EVENING_US} />);
    expect(html).toContain('Dec 3, 2026');
    expect(html).toContain(`dateTime="${new Date(LATE_EVENING_US).toISOString()}"`);
  });

  it('shows the viewer’s own day once mounted', () => {
    render(<LocalDate value={LATE_EVENING_US} prefix="Listed" />);
    expect(screen.getByText('Listed Dec 2, 2026')).toBeInTheDocument();
  });

  it('offers the other named formats', () => {
    render(<LocalDate value={LATE_EVENING_US} format="dateTime" />);
    expect(screen.getByText('Dec 2, 2026, 8:30 PM')).toBeInTheDocument();
  });
});
