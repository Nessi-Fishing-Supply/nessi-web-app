/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';

import type { ListingWithPhotos } from '@/features/listings/types/listing';
import QuickEditPrice from '../index';

vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('@/features/listings/hooks/use-listings', () => ({
  useUpdateListing: () => ({ mutate: vi.fn(), isPending: false }),
}));

const listing = {
  id: 'l1',
  title: 'Sage X',
  price_cents: 14000,
  watcher_count: 0,
} as unknown as ListingWithPhotos;

beforeEach(() => {
  vi.useFakeTimers();
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('QuickEditPrice', () => {
  it('says why Save is disabled under $1', async () => {
    render(<QuickEditPrice listing={listing} isOpen onClose={vi.fn()} />);
    await act(async () => {
      vi.advanceTimersByTime(20);
    });
    const input = screen.getByLabelText('Price');
    fireEvent.change(input, { target: { value: '0.50' } });
    await act(async () => {
      vi.advanceTimersByTime(250);
    });

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    const hint = screen.getByText('Enter a price of at least $1.00.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toContain(hint.id);
  });
});
