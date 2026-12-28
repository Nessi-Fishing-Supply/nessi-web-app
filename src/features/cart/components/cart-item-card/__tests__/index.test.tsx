/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { CartItemWithListing } from '@/features/cart/types/cart';
import CartItemCard from '..';

function item(overrides: Partial<CartItemWithListing['listing']> = {}) {
  return {
    id: 'cart-1',
    listing_id: 'listing-1',
    quantity: 1,
    price_at_add: 9000,
    fulfillment_method: null,
    hold: null,
    listing: {
      title: 'Penn Battle III 3000',
      price_cents: 9000,
      cover_photo_url: null,
      listing_photos: [],
      status: 'active',
      condition: 'good',
      quantity: 1,
      shipping_paid_by: 'seller',
      shipping_price_cents: null,
      local_pickup: true,
      location_city: 'Cedar Key',
      location_state: 'FL',
      ...overrides,
    },
  } as unknown as CartItemWithListing;
}

describe('CartItemCard', () => {
  afterEach(cleanup);

  it('names the pickup place in its own capitalization when the line also ships', () => {
    render(<CartItemCard item={item()} onRemove={vi.fn()} />);
    expect(screen.getByText('Ships, or Local Pickup in Cedar Key, FL')).toBeInTheDocument();
  });

  it('names the pickup place for a pickup-only line', () => {
    render(<CartItemCard item={item({ shipping_paid_by: null })} onRemove={vi.fn()} />);
    expect(screen.getByText('Local Pickup in Cedar Key, FL Only')).toBeInTheDocument();
  });
});
