/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import OrderStatusBadge from '../index';
import type { OrderStatus } from '@/features/orders/types/order';

beforeEach(() => {
  cleanup();
});

describe('OrderStatusBadge', () => {
  it('renders "Paid" for paid status', () => {
    render(<OrderStatusBadge status="paid" />);
    expect(screen.getByText('Paid')).toBeInTheDocument();
  });

  it('renders "Under Review" for disputed status', () => {
    // A disputed order is frozen while a person reviews it; that is what both parties are told.
    render(<OrderStatusBadge status="disputed" />);
    expect(screen.getByText('Under Review')).toBeInTheDocument();
  });

  it('falls back to the raw status when it is missing from the label map', () => {
    // A status added to the database before STATUS_LABELS catches up is the one
    // case that puts an unlabeled enum value in front of a buyer. Pinned so the
    // fallback stays visible rather than rendering nothing.
    render(<OrderStatusBadge status={'canceled' as OrderStatus} />);
    expect(screen.getByText('canceled')).toBeInTheDocument();
  });
});
