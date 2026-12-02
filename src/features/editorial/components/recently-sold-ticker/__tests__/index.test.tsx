/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import RecentlySoldTicker from '../index';

const sales = [
  { title: 'Shimano Baitrunner', price: 12999, thumbnail: '/baitrunner.webp', timeAgo: '1m ago' },
  { title: 'Orvis Battenkill', price: 24900, thumbnail: '/battenkill.webp', timeAgo: '5m ago' },
  { title: 'Penn Senator', price: 8900, thumbnail: '/senator.webp', timeAgo: '12m ago' },
];

beforeEach(() => {
  cleanup();
});

describe('RecentlySoldTicker', () => {
  it('shows every sale at once, all of them readable', () => {
    render(<RecentlySoldTicker sales={sales} />);
    for (const sale of sales) {
      expect(screen.getByText(sale.title)).toBeVisible();
    }
    expect(screen.getByText('$129.99')).toBeInTheDocument();
    expect(screen.getByText('5m ago')).toBeInTheDocument();
  });

  // The price is the seller's asking price: Nessi does not publish what a buyer paid. Labeling it
  // "asked" read as a defect; claiming "sold for" would be untrue. It is shown plainly.
  it('shows the price plainly, with no "asked" or "sold for" label', () => {
    render(<RecentlySoldTicker sales={sales} />);
    expect(screen.queryByText(/asked/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/sold for/i)).not.toBeInTheDocument();
  });

  it('renders a labeled list of sales', () => {
    render(<RecentlySoldTicker sales={sales} />);
    expect(screen.getByRole('list', { name: 'Recently sold items' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('renders without crashing when sales array is empty', () => {
    render(<RecentlySoldTicker sales={[]} />);
    expect(screen.getByText('Recently sold')).toBeInTheDocument();
  });
});
