/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { IconType } from 'react-icons';
import TabBarItem, { type TabItem } from '../index';

const OutlineIcon: IconType = (props) => <svg data-testid="outline-icon" {...props} />;
const SolidIcon: IconType = (props) => <svg data-testid="solid-icon" {...props} />;

const baseItem: TabItem = {
  id: 'inbox',
  label: 'Inbox',
  href: '/dashboard/messages',
  icon: OutlineIcon,
  activeIcon: SolidIcon,
  isActive: false,
};

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('TabBarItem', () => {
  it('renders a link named by the label when no gate is given', () => {
    render(<TabBarItem item={baseItem} />);
    const link = screen.getByRole('link', { name: 'Inbox' });
    expect(link).toHaveAttribute('href', '/dashboard/messages');
    expect(link).not.toHaveAttribute('aria-current');
    expect(link).not.toHaveAttribute('aria-busy');
    expect(screen.getByTestId('outline-icon')).toBeInTheDocument();
  });

  it('marks the active item with aria-current="page" and the solid icon', () => {
    render(<TabBarItem item={{ ...baseItem, isActive: true }} />);
    expect(screen.getByRole('link', { name: 'Inbox' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('solid-icon')).toBeInTheDocument();
    expect(screen.queryByTestId('outline-icon')).not.toBeInTheDocument();
  });

  it('sets aria-busy on a busy link', () => {
    render(<TabBarItem item={{ ...baseItem, busy: true }} />);
    expect(screen.getByRole('link', { name: 'Inbox' })).toHaveAttribute('aria-busy', 'true');
  });

  it('folds the dot label into the accessible name and hides the visible dot', () => {
    const { container } = render(
      <TabBarItem item={{ ...baseItem, dot: true, dotLabel: '3 unread' }} />,
    );
    expect(screen.getByRole('link', { name: 'Inbox, 3 unread' })).toBeInTheDocument();
    expect(container.querySelector('[class*="dot"]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders a dialog-opening button instead of a link when a gate is given', () => {
    const gate = vi.fn();
    render(<TabBarItem item={{ ...baseItem, gate }} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Inbox' });
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    expect(button).toHaveAttribute('type', 'button');
    fireEvent.click(button);
    expect(gate).toHaveBeenCalledTimes(1);
  });

  it('hides the visible label from AT so the name is not read twice', () => {
    render(<TabBarItem item={baseItem} />);
    expect(screen.getByText('Inbox')).toHaveAttribute('aria-hidden', 'true');
  });

  it('applies the row class for the lg text-row variant', () => {
    render(<TabBarItem item={baseItem} variant="row" />);
    expect(screen.getByRole('link', { name: 'Inbox' }).className).toContain('row');
  });
});
