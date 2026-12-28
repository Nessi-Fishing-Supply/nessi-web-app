/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

const mutateAsync = vi.hoisted(() => vi.fn());
const preconditions = vi.hoisted(() => ({
  current: { activeListingsCount: 0, activeOrdersCount: 0 },
}));

vi.mock('@/features/members/hooks/use-seller', () => ({
  useSellerPreconditions: () => ({ data: preconditions.current, isLoading: false }),
  useToggleSeller: () => ({ mutateAsync, isPending: false }),
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('@/components/layout/confirmation-dialog', () => ({
  default: ({ isOpen, title }: { isOpen: boolean; title: string }) =>
    isOpen ? <div role="alertdialog" aria-label={title} /> : null,
}));

import SellerSettings from '../index';
import type { Member } from '@/features/members/types/member';

const member = (is_seller: boolean) => ({ is_seller }) as unknown as Member;

describe('Seller settings', () => {
  afterEach(() => {
    cleanup();
    mutateAsync.mockReset();
    preconditions.current = { activeListingsCount: 0, activeOrdersCount: 0 };
  });

  it('turns selling on from one labeled switch', () => {
    mutateAsync.mockResolvedValue(undefined);
    render(<SellerSettings member={member(false)} />);
    const toggle = screen.getByRole('switch', { name: 'Sell on Your Profile' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveAccessibleDescription(/list gear under your own name/i);

    fireEvent.click(toggle);
    expect(mutateAsync).toHaveBeenCalledWith(true);
  });

  it('asks before turning selling off when listings would be archived', () => {
    preconditions.current = { activeListingsCount: 2, activeOrdersCount: 0 };
    render(<SellerSettings member={member(true)} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Sell on Your Profile' }));

    expect(screen.getByRole('alertdialog', { name: 'Turn off selling?' })).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('cannot be turned off during a sale, and the switch says why', () => {
    preconditions.current = { activeListingsCount: 0, activeOrdersCount: 1 };
    render(<SellerSettings member={member(true)} />);
    const toggle = screen.getByRole('switch', { name: /^Sell on Your Profile\. Can’t turn off:/ });
    expect(toggle).toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(toggle);
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('explains a blocked switch in a banner that links to Sales', () => {
    preconditions.current = { activeListingsCount: 0, activeOrdersCount: 2 };
    render(<SellerSettings member={member(true)} />);
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent('Selling can’t be turned off yet');
    expect(banner).toHaveTextContent(/You have 2 sales in progress/);
    expect(screen.getByRole('link', { name: 'Go to Sales' })).toHaveAttribute(
      'href',
      '/dashboard/sales',
    );
  });

  it('says what turning selling off would do before it is done', () => {
    preconditions.current = { activeListingsCount: 3, activeOrdersCount: 0 };
    render(<SellerSettings member={member(true)} />);
    expect(screen.getByText('If You Turn Selling Off')).toBeInTheDocument();
    expect(screen.getByText(/Your 3 active listings are archived/)).toBeInTheDocument();
  });

  it('shows no consequences to a member who is not selling', () => {
    render(<SellerSettings member={member(false)} />);
    expect(screen.queryByText('If You Turn Selling Off')).not.toBeInTheDocument();
  });
});
