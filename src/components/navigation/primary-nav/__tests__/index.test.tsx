/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react';
import {
  HiOutlineHome,
  HiHome,
  HiOutlineSearch,
  HiSearch,
  HiOutlineHeart,
  HiHeart,
} from 'react-icons/hi';
import type { TabItem } from '@/components/navigation/tab-bar-item';
import PrimaryNav from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const items: TabItem[] = [
  {
    id: 'home',
    label: 'Home',
    href: '/',
    icon: HiOutlineHome,
    activeIcon: HiHome,
    isActive: false,
  },
  {
    id: 'browse',
    label: 'Browse',
    href: '/search',
    icon: HiOutlineSearch,
    activeIcon: HiSearch,
    isActive: false,
  },
  {
    id: 'saved',
    label: 'Saved',
    href: '/dashboard/watchlist',
    icon: HiOutlineHeart,
    activeIcon: HiHeart,
    isActive: true,
  },
];

describe('PrimaryNav', () => {
  it('renders a navigation landmark named Primary', () => {
    render(<PrimaryNav items={items} sell={<button type="button">Sell</button>} />);
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
  });

  it('renders one row per item followed by the sell slot', () => {
    render(<PrimaryNav items={items} sell={<button type="button">Sell</button>} />);
    const rows = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByRole('link', { name: 'Browse' })).toHaveAttribute(
      'href',
      '/search',
    );
    expect(within(rows[1]).getByRole('link', { name: 'Saved' })).toHaveAttribute(
      'href',
      '/dashboard/watchlist',
    );
    expect(within(rows[2]).getByRole('button', { name: 'Sell' })).toBeInTheDocument();
  });

  it('leaves Home to the logo beside it', () => {
    render(<PrimaryNav items={items} />);
    expect(screen.queryByRole('link', { name: 'Home' })).not.toBeInTheDocument();
  });

  it('marks only the active item with aria-current="page"', () => {
    render(<PrimaryNav items={items} sell={null} />);
    expect(screen.getByRole('link', { name: 'Saved' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Browse' })).not.toHaveAttribute('aria-current');
  });

  it('renders a gated item as a dialog-opening button, not a link', () => {
    const gate = vi.fn();
    render(
      <PrimaryNav
        items={[{ ...items[1], id: 'inbox', label: 'Messages', href: '/dashboard/messages', gate }]}
        sell={null}
      />,
    );
    const button = screen.getByRole('button', { name: 'Messages' });
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByRole('link', { name: 'Messages' })).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(gate).toHaveBeenCalledTimes(1);
  });
});
