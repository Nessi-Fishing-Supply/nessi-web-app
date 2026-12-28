/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { CartDoodle } from '@/components/media/doodle';
import EmptyState from '../index';

afterEach(cleanup);

describe('EmptyState', () => {
  it('announces the headline as a heading', () => {
    render(<EmptyState message="Nothing saved yet" />);
    expect(screen.getByRole('heading', { name: 'Nothing saved yet' })).toBeInTheDocument();
  });

  it('renders the description when one is given', () => {
    render(<EmptyState message="Nothing saved yet" description="Tap the heart on any listing." />);
    expect(screen.getByText('Tap the heart on any listing.')).toBeInTheDocument();
  });

  it('renders no description paragraph when none is given', () => {
    const { container } = render(<EmptyState message="Nothing saved yet" />);
    expect(container.querySelector('p')).toBeNull();
  });

  it('hides the icon from screen readers — it repeats the headline, it does not add to it', () => {
    render(<EmptyState message="Nothing saved yet" icon={<svg data-testid="glyph" />} />);
    const icon = screen.getByTestId('glyph').parentElement;
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows the doodle it is handed, once, inside that hidden slot', () => {
    const { container } = render(<EmptyState message="Your Cart Is Empty" icon={<CartDoodle />} />);
    const plates = container.querySelectorAll('svg');
    expect(plates).toHaveLength(1);
    expect(plates[0].closest('span[aria-hidden="true"]')).not.toBeNull();
  });

  it('renders no icon slot when no icon is passed', () => {
    const { container } = render(<EmptyState message="Nothing saved yet" />);
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
  });
});

describe('EmptyState — the call to action', () => {
  it('renders a navigating CTA as a link, so it can be opened in a new tab', () => {
    render(<EmptyState message="No results" ctaLabel="Browse all listings" ctaHref="/" />);
    const cta = screen.getByRole('link', { name: 'Browse all listings' });
    expect(cta).toHaveAttribute('href', '/');
  });

  it('renders an acting CTA as a button', () => {
    const onCtaClick = vi.fn();
    render(
      <EmptyState message="No results" ctaLabel="Clear All Filters" onCtaClick={onCtaClick} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear All Filters' }));
    expect(onCtaClick).toHaveBeenCalledTimes(1);
  });

  it('prefers the link when both a href and a handler are given', () => {
    render(<EmptyState message="No results" ctaLabel="Go" ctaHref="/" onCtaClick={vi.fn()} />);
    expect(screen.getByRole('link', { name: 'Go' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders no CTA when there is nowhere to send anyone', () => {
    render(<EmptyState message="No results" ctaHref="/" />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('EmptyState — the action slot and density', () => {
  it('renders a custom action in place of the CTA, for empties with more than one way forward', () => {
    render(
      <EmptyState
        message="No orders yet"
        action={
          <>
            <a href="#browse">Browse</a>
            <a href="#sell">Sell</a>
          </>
        }
      />,
    );
    expect(screen.getByRole('link', { name: 'Browse' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sell' })).toBeInTheDocument();
  });

  it('lets the action slot win over ctaLabel, so a page never shows two primary actions', () => {
    render(
      <EmptyState
        message="No orders yet"
        ctaLabel="Browse"
        ctaHref="/"
        action={<button type="button">Retry</button>}
      />,
    );
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Browse' })).not.toBeInTheDocument();
  });

  it('keeps the same content and heading in the compact density', () => {
    render(<EmptyState compact message="Nothing here" description="Try again later." />);
    expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument();
    expect(screen.getByText('Try again later.')).toBeInTheDocument();
  });

  it('marks the compact density on the root, so a dashboard panel can hold it', () => {
    const { container } = render(<EmptyState compact message="Nothing here" />);
    expect(container.firstElementChild).toHaveAttribute('data-density', 'compact');
  });

  it('titles a page-level empty state h2, and one inside a titled section h3', () => {
    const { rerender } = render(<EmptyState message="Nothing saved yet" />);
    expect(
      screen.getByRole('heading', { name: 'Nothing saved yet', level: 2 }),
    ).toBeInTheDocument();
    rerender(<EmptyState message="Nothing saved yet" headingLevel={3} />);
    expect(
      screen.getByRole('heading', { name: 'Nothing saved yet', level: 3 }),
    ).toBeInTheDocument();
  });
});
