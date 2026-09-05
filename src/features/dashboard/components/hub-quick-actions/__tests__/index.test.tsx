/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HubQuickActions from '../index';

beforeEach(() => {
  cleanup();
});

const icon = <svg data-testid="icon" />;

describe('HubQuickActions', () => {
  it('renders one link per action with href, badge label and subtitle', () => {
    render(
      <HubQuickActions
        actions={[
          {
            id: 'messages',
            icon,
            label: 'Messages',
            href: '/dashboard/messages',
            badge: 3,
            badgeLabel: '3 unread',
          },
          { id: 'saved', icon, label: 'Saved', href: '/dashboard/watchlist', subtitle: '4 items' },
        ]}
      />,
    );
    const messages = screen.getByRole('link', { name: /messages/i });
    expect(messages).toHaveAttribute('href', '/dashboard/messages');
    expect(messages).toHaveAccessibleDescription('3 unread');
    expect(screen.getByText('4 items')).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });
});
