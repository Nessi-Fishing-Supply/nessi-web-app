/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, cleanup } from '@testing-library/react';
import { HiOutlineHome, HiHome, HiOutlineSearch, HiSearch } from 'react-icons/hi';
import type { TabItem } from '@/components/navigation/tab-bar-item';
import BottomTabBar from '../index';

const item = (id: string, label: string, href: string, extra: Partial<TabItem> = {}): TabItem => ({
  id,
  label,
  href,
  icon: HiOutlineHome,
  activeIcon: HiHome,
  isActive: false,
  ...extra,
});

const items: TabItem[] = [
  item('home', 'Home', '/', { isActive: true }),
  item('browse', 'Browse', '/search', { icon: HiOutlineSearch, activeIcon: HiSearch }),
  item('inbox', 'Messages', '/dashboard/messages', { busy: true }),
  item('saved', 'Saved', '/dashboard/watchlist', { gate: vi.fn() }),
];

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('BottomTabBar', () => {
  it('renders a Primary navigation with the sell slot between Browse and Messages', () => {
    render(<BottomTabBar items={items} sell={<button type="button">Sell stub</button>} />);
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(nav).toHaveAttribute('data-shell-bottom-bar');
    const slots = within(nav).getAllByRole('listitem');
    expect(slots).toHaveLength(5);
    expect(within(slots[0]).getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(within(slots[1]).getByRole('link', { name: 'Browse' })).toBeInTheDocument();
    expect(within(slots[2]).getByRole('button', { name: 'Sell stub' })).toBeInTheDocument();
    expect(within(slots[3]).getByRole('link', { name: 'Messages' })).toBeInTheDocument();
    expect(within(slots[4]).getByRole('button', { name: 'Saved' })).toBeInTheDocument();
  });

  it('passes active, busy and gate through to the items', () => {
    render(<BottomTabBar items={items} sell={null} />);
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Browse' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Messages' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Saved' })).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    );
  });

  it('omits hidden and inert by default', () => {
    render(<BottomTabBar items={items} sell={null} />);
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(nav).not.toHaveAttribute('hidden');
    expect(nav).not.toHaveAttribute('inert');
  });

  it('is removed from view with the hidden attribute', () => {
    render(<BottomTabBar items={items} sell={null} hidden />);
    // dom-accessibility-api computes "" for the name of a directly `hidden` node (accname
    // step 2A, "Hidden Not Referenced"), so a `name` filter can't be combined with
    // `hidden: true` here — assert the label via the attribute instead.
    const nav = screen.getByRole('navigation', { hidden: true });
    expect(nav).toHaveAttribute('aria-label', 'Primary');
    expect(nav).toHaveAttribute('hidden');
    expect(nav).not.toBeVisible();
  });

  it('carries the inert attribute while an overlay is open', () => {
    render(<BottomTabBar items={items} sell={null} inert />);
    expect(screen.getByRole('navigation', { name: 'Primary', hidden: true })).toHaveAttribute(
      'inert',
    );
  });
});
