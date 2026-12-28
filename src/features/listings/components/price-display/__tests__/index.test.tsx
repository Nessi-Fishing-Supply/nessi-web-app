/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import PriceDisplay from '../index';

beforeEach(() => {
  cleanup();
});

describe('PriceDisplay', () => {
  it('renders formatted price in standard variant with "or offer" text', () => {
    render(<PriceDisplay price={2999} />);
    expect(screen.getByText('$29.99')).toBeInTheDocument();
    expect(screen.getByText('or offer')).toBeInTheDocument();
  });

  it('writes a whole-dollar price the way the design system does — no cents, with separators', () => {
    const { rerender } = render(<PriceDisplay price={14000} />);
    expect(screen.getByText('$140')).toBeInTheDocument();

    rerender(<PriceDisplay price={140000} />);
    expect(screen.getByText('$1,400')).toBeInTheDocument();
  });

  it('renders below-avg label and still offers to negotiate', () => {
    render(<PriceDisplay price={1500} variant="below-avg" />);
    expect(screen.getByText('below avg resale')).toBeInTheDocument();
    // Below average is a signal ADDED to the standard price, not a replacement for it.
    expect(screen.getByText('or offer')).toBeInTheDocument();
  });

  it('renders strikethrough original price and drop badge in price-drop variant', () => {
    render(<PriceDisplay price={1999} originalPrice={2999} variant="price-drop" />);
    expect(screen.getByText('$19.99')).toBeInTheDocument();
    expect(screen.getByText('$29.99')).toBeInTheDocument();
    const badge = screen.getByLabelText(/% price drop/);
    expect(badge).toBeInTheDocument();
    expect(badge.textContent).toMatch(/-\d+%/);
  });

  it('replaces "or offer" with the percentage badge on a price drop', () => {
    render(<PriceDisplay price={1999} originalPrice={2999} variant="price-drop" />);
    expect(screen.queryByText('or offer')).not.toBeInTheDocument();
  });

  it('renders the watcher count as the design system badge reading "N watching"', () => {
    const { rerender } = render(<PriceDisplay price={999} watcherCount={1} />);
    expect(screen.getByText('1 watching')).toBeInTheDocument();

    rerender(<PriceDisplay price={999} watcherCount={12} />);
    expect(screen.getByText('12 watching')).toBeInTheDocument();
  });

  it('hides the decorative heart from assistive technology', () => {
    const { container } = render(<PriceDisplay price={999} watcherCount={12} />);
    const heart = container.querySelector('svg');
    expect(heart).not.toBeNull();
    expect(heart).toHaveAttribute('aria-hidden', 'true');
  });

  it('does not render watcher row when watcherCount is 0 or undefined', () => {
    const { rerender } = render(<PriceDisplay price={999} watcherCount={0} />);
    expect(screen.queryByText(/watching/)).not.toBeInTheDocument();

    rerender(<PriceDisplay price={999} />);
    expect(screen.queryByText(/watching/)).not.toBeInTheDocument();
  });

  it('writes the same money in the card context as in the detail context', () => {
    const { container: detail } = render(<PriceDisplay price={14000} />);
    expect(detail.querySelector('span')?.textContent).toBe('$140');

    cleanup();

    const { container: card } = render(<PriceDisplay price={14000} context="card" />);
    expect(card.querySelector('span')?.textContent).toBe('$140');
  });
});
