/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import NotificationRow from '../index';

const baseProps = {
  type: 'sale' as const,
  title: 'Your rod sold!',
  description: 'G. Loomis IMX-PRO sold for $320',
  timestamp: new Date(Date.now() - 5 * 60 * 1000), // 5 minutes ago
  isRead: false,
};

beforeEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('NotificationRow', () => {
  it('renders title and description', () => {
    render(<NotificationRow {...baseProps} />);
    expect(screen.getByText('Your rod sold!')).toBeInTheDocument();
    expect(screen.getByText('G. Loomis IMX-PRO sold for $320')).toBeInTheDocument();
  });

  it('calls onClick when the row is clicked', () => {
    const onClick = vi.fn();
    render(<NotificationRow {...baseProps} onClick={onClick} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not render the unread dot when isRead is true', () => {
    const { container } = render(<NotificationRow {...baseProps} isRead={true} />);
    expect(container.querySelector('[class*="dot"]')).not.toBeInTheDocument();
  });

  it('announces read state to a screen reader, not by color alone', () => {
    render(<NotificationRow {...baseProps} isRead={false} />);
    expect(screen.getByRole('button')).toHaveAccessibleName(/unread/i);

    cleanup();
    render(<NotificationRow {...baseProps} isRead />);
    expect(screen.getByRole('button')).toHaveAccessibleName(/\bread\b/i);
  });

  it('puts the timestamp in the accessible name, not only on screen', () => {
    render(<NotificationRow {...baseProps} />);
    expect(screen.getByRole('button')).toHaveAccessibleName(/5 minutes ago/);
  });

  it('formats the timestamp through the shared clock rather than a private ladder', () => {
    render(<NotificationRow {...baseProps} />);
    // The shared DateTimeDisplay says "5 minutes ago"; the deleted private formatter said "5m ago".
    expect(screen.getByText('5 minutes ago')).toBeInTheDocument();
    expect(screen.queryByText('5m ago')).not.toBeInTheDocument();
  });

  it('renders a machine-readable time element', () => {
    const timestamp = new Date('2026-03-14T12:00:00Z');
    const { container } = render(<NotificationRow {...baseProps} timestamp={timestamp} />);
    expect(container.querySelector('time')).toHaveAttribute('datetime', timestamp.toISOString());
  });

  it('accepts an ISO string timestamp straight off a database row', () => {
    const iso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    render(<NotificationRow {...baseProps} timestamp={iso} />);
    expect(screen.getByText('2 hours ago')).toBeInTheDocument();
  });

  it('labels the row by notification type from the shared config', () => {
    render(<NotificationRow {...baseProps} type="price_drop" />);
    expect(screen.getByRole('button')).toHaveAccessibleName(/price drop/i);
  });

  it('accepts the design system short aliases as well as canonical types', () => {
    render(<NotificationRow {...baseProps} type="price-drop" />);
    expect(screen.getByRole('button')).toHaveAccessibleName(/price drop/i);
  });

  it('falls back to a generic label for a type the client does not know yet', () => {
    render(<NotificationRow {...baseProps} type={'shop_invited' as never} />);
    expect(screen.getByRole('button')).toHaveAccessibleName(/notification/i);
  });

  it('omits the description line when there is no body', () => {
    render(<NotificationRow {...baseProps} description={null} />);
    expect(screen.getByText('Your rod sold!')).toBeInTheDocument();
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('hides decorative marks from assistive technology', () => {
    const { container } = render(<NotificationRow {...baseProps} />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('[class*="dot"]')).toHaveAttribute('aria-hidden', 'true');
  });
});
