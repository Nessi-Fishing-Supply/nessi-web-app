/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HubShowcase from '../hub-showcase';

const nav = vi.hoisted(() => ({
  pathname: '/dev/components',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('HubShowcase', () => {
  it('renders the seller KPI grid with the only honest trend', () => {
    render(<HubShowcase />);
    // The seller grid and the loading grid share these four labels (2 each).
    expect(screen.getAllByText('Active listings')).toHaveLength(2);
    expect(screen.getAllByText('To ship')).toHaveLength(2);
    expect(screen.getAllByText('Pending escrow')).toHaveLength(2);
    expect(screen.getAllByText('Sales this month')).toHaveLength(2);
    // Only the seller grid carries a trend row.
    expect(screen.getByText('+25%')).toBeInTheDocument();
    expect(screen.getByText('vs last month')).toBeInTheDocument();
    expect(screen.getByText('$412.50')).toBeInTheDocument();
  });

  it('renders four loading tiles with an em dash and aria-busy', () => {
    render(<HubShowcase />);
    const dashes = screen.getAllByText('—');
    expect(dashes).toHaveLength(4);
    dashes.forEach((dash) => expect(dash.closest('[aria-busy="true"]')).not.toBeNull());
  });

  it('renders the shop-context grid with the sales-reporting note', () => {
    render(<HubShowcase />);
    expect(screen.getByText('Total views')).toBeInTheDocument();
    expect(screen.getByText('Watchers')).toBeInTheDocument();
    expect(screen.getByText('1,284')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Shop sales reporting is coming — your personal sales are under your member profile',
      ),
    ).toBeInTheDocument();
  });

  it('names quick actions by their label and folds badge/subtitle text into the description', () => {
    render(<HubShowcase />);
    const messages = screen.getByRole('link', { name: 'Messages' });
    expect(messages).toHaveAttribute('href', '/dashboard/messages');
    expect(messages).toHaveAccessibleDescription('3 unread');

    // Subtitle + badgeLabel are description, not name (QuickActionCard uses aria-labelledby).
    const orders = screen.getByRole('link', { name: 'Orders' });
    expect(orders).toHaveAttribute('href', '/dashboard/orders');
    expect(orders).toHaveAccessibleDescription(/1 awaiting your confirmation/);
    expect(orders).toHaveAccessibleDescription(/2 active orders/);
    expect(screen.getByText('1 awaiting your confirmation')).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Listings' })).toHaveAccessibleDescription('4 drafts');
  });

  it('renders the sales card with its screen-reader summary', () => {
    render(<HubShowcase />);
    expect(screen.getByText('18 orders in the last 8 weeks, 5 this week')).toBeInTheDocument();
  });

  it('never renders a main landmark', () => {
    render(<HubShowcase />);
    expect(document.querySelector('main')).toBeNull();
  });
});
