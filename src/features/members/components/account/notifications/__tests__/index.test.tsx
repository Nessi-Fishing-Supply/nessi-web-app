/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

const mutateAsync = vi.hoisted(() => vi.fn());

vi.mock('@/features/members/hooks/use-member', () => ({
  useUpdateMember: () => ({ mutateAsync, isPending: false }),
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

import Notifications from '../index';
import type { Member } from '@/features/members/types/member';

const member = { notification_preferences: null } as unknown as Member;

describe('Notification preferences', () => {
  afterEach(() => {
    cleanup();
    mutateAsync.mockReset();
  });

  it('names each switch for the emails it actually controls', () => {
    render(<Notifications member={member} userId="u" />);
    expect(screen.getByText('Messages and Offers')).toBeInTheDocument();
    expect(screen.getByText('Orders')).toBeInTheDocument();
    expect(screen.getByText('Price Drops')).toBeInTheDocument();
    expect(screen.getByText(/something you saved drops in price/i)).toBeInTheDocument();
  });

  it('shows each preference as a switch, described by the emails it stops', () => {
    render(<Notifications member={member} userId="u" />);
    expect(screen.getAllByRole('switch')).toHaveLength(4);
    const orders = screen.getByRole('switch', { name: 'Orders Emails' });
    expect(orders).toHaveAttribute('aria-checked', 'true');
    expect(orders).toHaveAccessibleDescription(/when an order is shipped/i);
  });

  it('saves a preference the moment its switch is flipped', () => {
    mutateAsync.mockResolvedValue(undefined);
    render(<Notifications member={member} userId="u" />);
    fireEvent.click(screen.getByRole('switch', { name: 'Price Drops Emails' }));
    expect(mutateAsync).toHaveBeenCalledTimes(1);
    const { data } = mutateAsync.mock.calls[0][0];
    expect(data.notification_preferences.email.listing_activity).toBe(false);
    expect(data.notification_preferences.email.order_updates).toBe(true);
  });

  it('promises nothing that does not exist', () => {
    render(<Notifications member={member} userId="u" />);
    expect(screen.queryByText(/likes/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/promotional emails and deals/i)).not.toBeInTheDocument();
    // Nothing asks the browser for permission, so a browser switch would do nothing.
    expect(screen.queryByText(/browser notifications/i)).not.toBeInTheDocument();
    expect(screen.getByText(/no marketing email/i)).toBeInTheDocument();
  });
});
