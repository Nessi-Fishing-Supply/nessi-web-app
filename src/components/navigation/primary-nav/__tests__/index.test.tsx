/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react';
import { HiOutlineHome, HiHome, HiOutlineSearch, HiSearch } from 'react-icons/hi';
import type { TabItem } from '@/components/navigation/tab-bar-item';
import PrimaryNav from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const items: TabItem[] = [
  { id: 'home', label: 'Home', href: '/', icon: HiOutlineHome, activeIcon: HiHome, isActive: true },
  {
    id: 'browse',
    label: 'Browse',
    href: '/search',
    icon: HiOutlineSearch,
    activeIcon: HiSearch,
    isActive: false,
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
    expect(within(rows[0]).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(rows[1]).getByRole('link', { name: 'Browse' })).toHaveAttribute(
      'href',
      '/search',
    );
    expect(within(rows[2]).getByRole('button', { name: 'Sell' })).toBeInTheDocument();
  });

  it('marks only the active item with aria-current="page"', () => {
    render(<PrimaryNav items={items} sell={null} />);
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Browse' })).not.toHaveAttribute('aria-current');
  });

  it('renders a gated item as a dialog-opening button, not a link', () => {
    const gate = vi.fn();
    render(
      <PrimaryNav
        items={[{ ...items[1], id: 'inbox', label: 'Inbox', href: '/dashboard/messages', gate }]}
        sell={null}
      />,
    );
    const button = screen.getByRole('button', { name: 'Inbox' });
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByRole('link', { name: 'Inbox' })).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(gate).toHaveBeenCalledTimes(1);
  });

  it('applies an extra className to the nav element', () => {
    render(<PrimaryNav items={items} sell={null} className="extra" />);
    expect(screen.getByRole('navigation', { name: 'Primary' })).toHaveClass('extra');
  });
});
