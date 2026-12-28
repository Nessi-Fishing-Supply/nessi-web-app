/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import PayoutHistory from '../index';

const history = vi.hoisted(() => ({
  value: { data: undefined as unknown, isLoading: false },
}));
vi.mock('@/features/orders/hooks/use-payout-history', () => ({
  usePayoutHistory: () => history.value,
}));

const transfer = {
  id: 'tr_1',
  orderId: 'order-1',
  createdAt: '2026-12-20T15:00:00.000Z',
  amount: 12000,
  nessiFeeCents: 720,
  netAmount: 11280,
};

beforeEach(() => {
  cleanup();
  history.value = { data: { transfers: [transfer] }, isLoading: false };
});

describe('PayoutHistory', () => {
  it('opens a payout’s sale in the seller’s Sales, where a sale lives', () => {
    render(<PayoutHistory />);
    expect(screen.getByRole('link', { name: 'View Order' })).toHaveAttribute(
      'href',
      '/dashboard/sales?orderId=order-1',
    );
  });

  it('shows a dash in place of the link when the payout names no order', () => {
    history.value = {
      data: { transfers: [{ ...transfer, orderId: null }] },
      isLoading: false,
    };
    render(<PayoutHistory />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('says so when there are no payouts yet', () => {
    history.value = { data: { transfers: [] }, isLoading: false };
    render(<PayoutHistory />);
    expect(screen.getByText('No Payouts Yet')).toBeInTheDocument();
  });
});
