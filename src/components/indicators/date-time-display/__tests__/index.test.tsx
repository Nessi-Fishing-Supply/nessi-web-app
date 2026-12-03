/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import DateTimeDisplay from '../index';

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('DateTimeDisplay — relative', () => {
  it('renders a bare relative string with no verb of its own', () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    render(<DateTimeDisplay date={twoHoursAgo} format="relative" />);
    expect(screen.getByText('2 hours ago')).toBeInTheDocument();
  });

  it('puts the caller-supplied prefix in front of the relative string', () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    render(<DateTimeDisplay date={threeDaysAgo} format="relative" prefix="Blocked" />);
    expect(screen.getByText('Blocked 3 days ago')).toBeInTheDocument();
  });

  it('singularizes the unit', () => {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    render(<DateTimeDisplay date={oneHourAgo} format="relative" prefix="Listed" />);
    expect(screen.getByText('Listed 1 hour ago')).toBeInTheDocument();
  });

  it('renders "just now" under a minute', () => {
    render(<DateTimeDisplay date={new Date()} format="relative" prefix="Listed" />);
    expect(screen.getByText('Listed just now')).toBeInTheDocument();
  });
});

describe('DateTimeDisplay — absolute', () => {
  it('renders a full human-readable date', () => {
    render(<DateTimeDisplay date={new Date('2026-03-14T12:00:00Z')} format="absolute" />);
    expect(screen.getByText('March 14, 2026')).toBeInTheDocument();
  });

  it('renders only the year at year precision, so "Member since 2023" is expressible', () => {
    render(
      <DateTimeDisplay
        date={new Date('2023-06-15T12:00:00Z')}
        format="absolute"
        precision="year"
        prefix="Member since"
      />,
    );
    expect(screen.getByText('Member since 2023')).toBeInTheDocument();
    expect(screen.queryByText(/june/i)).not.toBeInTheDocument();
  });

  it('accepts a string date', () => {
    render(<DateTimeDisplay date="2025-06-15T12:00:00Z" format="absolute" prefix="Sold" />);
    expect(screen.getByText('Sold June 15, 2025')).toBeInTheDocument();
  });
});

describe('DateTimeDisplay — countdown', () => {
  it('renders a bare duration that composes with the prefix verb', () => {
    const fourHoursFromNow = new Date(Date.now() + 4 * 60 * 60 * 1000 + 1000);
    render(
      <DateTimeDisplay
        date={fourHoursFromNow}
        format="countdown"
        prefix="Offer expires in"
        urgent
      />,
    );
    expect(screen.getByText('Offer expires in 4 hrs')).toBeInTheDocument();
  });

  it('falls back to minutes under an hour', () => {
    const inTenMinutes = new Date(Date.now() + 10 * 60 * 1000 + 1000);
    render(<DateTimeDisplay date={inTenMinutes} format="countdown" prefix="Expires in" />);
    expect(screen.getByText('Expires in 10 mins')).toBeInTheDocument();
  });

  it('renders "Expired" alone once elapsed, suppressing the lead-in prefix', () => {
    const anHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    render(<DateTimeDisplay date={anHourAgo} format="countdown" prefix="Offer expires in" />);
    expect(screen.getByText('Expired')).toBeInTheDocument();
    expect(screen.queryByText(/expires in/i)).not.toBeInTheDocument();
  });
});

describe('DateTimeDisplay — response time', () => {
  it('renders "< 1 hr" for anything under an hour', () => {
    render(<DateTimeDisplay format="response-time" hours={0.4} prefix="Responds in" />);
    expect(screen.getByText('Responds in < 1 hr')).toBeInTheDocument();
  });

  it('rounds a part-hour up to the next whole hour', () => {
    render(<DateTimeDisplay format="response-time" hours={5.2} prefix="Responds in" />);
    expect(screen.getByText('Responds in < 6 hrs')).toBeInTheDocument();
  });

  it('switches to days past 24 hours', () => {
    render(<DateTimeDisplay format="response-time" hours={30} prefix="Responds in" />);
    expect(screen.getByText('Responds in < 2 days')).toBeInTheDocument();
  });

  it('exposes the duration as a machine-readable ISO 8601 duration', () => {
    const { container } = render(<DateTimeDisplay format="response-time" hours={2} />);
    expect(container.querySelector('time')).toHaveAttribute('dateTime', 'PT2H');
  });

  it('renders nothing for a nonsense duration', () => {
    const { container } = render(<DateTimeDisplay format="response-time" hours={Number.NaN} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('DateTimeDisplay — semantics and accessibility', () => {
  it('renders a <time> element carrying a machine-readable timestamp', () => {
    const { container } = render(
      <DateTimeDisplay date="2026-03-14T12:00:00Z" format="absolute" prefix="Sold" />,
    );
    const el = container.querySelector('time');
    expect(el).not.toBeNull();
    expect(el).toHaveAttribute('dateTime', '2026-03-14T12:00:00.000Z');
  });

  it('exposes the absolute date behind a relative string', () => {
    const { container } = render(
      <DateTimeDisplay date="2026-03-14T12:00:00Z" format="relative" prefix="Listed" />,
    );
    expect(container.querySelector('time')).toHaveAttribute('title', 'March 14, 2026');
  });

  it('hides the decorative icon from assistive technology', () => {
    const { container } = render(<DateTimeDisplay date={new Date()} format="relative" />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders nothing for an unparseable date rather than throwing', () => {
    const { container } = render(<DateTimeDisplay date="not-a-date" format="relative" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('appends a suffix after the value', () => {
    render(
      <DateTimeDisplay
        date={new Date(Date.now() + 2 * 60 * 60 * 1000 + 1000)}
        format="countdown"
        suffix="left"
      />,
    );
    expect(screen.getByText('2 hrs left')).toBeInTheDocument();
  });
});

describe('DateTimeDisplay — hydration safety', () => {
  it('server-renders the deterministic absolute date, not a clock-dependent string', () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const html = renderToStaticMarkup(
      <DateTimeDisplay date={twoHoursAgo} format="relative" prefix="Listed" />,
    );
    expect(html).not.toContain('2 hours ago');
    expect(html).toContain(
      twoHoursAgo.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      }),
    );
  });

  it('server-renders the same absolute date the client paints first', () => {
    const soon = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const html = renderToStaticMarkup(<DateTimeDisplay date={soon} format="countdown" />);
    expect(html).not.toContain('hrs');
  });
});

describe('DateTimeDisplay — the viewer’s time zone', () => {
  it('shows an absolute date as the viewer’s day once mounted, after a UTC server paint', () => {
    const original = process.env.TZ;
    process.env.TZ = 'America/Chicago';
    try {
      // 02:30 UTC on Dec 3 is the evening of Dec 2 in Chicago.
      const lateEvening = new Date('2026-12-03T02:30:00Z');
      const html = renderToStaticMarkup(<DateTimeDisplay date={lateEvening} format="absolute" />);
      expect(html).toContain('December 3, 2026');
      render(<DateTimeDisplay date={lateEvening} format="absolute" />);
      expect(screen.getByText('December 2, 2026')).toBeInTheDocument();
    } finally {
      process.env.TZ = original;
    }
  });
});
