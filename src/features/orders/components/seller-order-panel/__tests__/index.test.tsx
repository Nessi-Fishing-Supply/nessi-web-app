/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import SellerOrderPanel, { addressLines } from '../index';
import type { OrderWithListing } from '@/features/orders/types/order';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next/image', () => ({
  default: ({ alt }: { alt?: string }) => <span role="img" aria-label={alt ?? ''} />,
}));
const { showToast } = vi.hoisted(() => ({ showToast: vi.fn() }));
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));
vi.mock('@/features/auth/context', () => ({ useAuth: () => ({ user: { id: 'seller-1' } }) }));
vi.mock('@/features/messaging/hooks/use-create-thread', () => ({
  useCreateThread: () => ({ mutate: () => {}, isPending: false }),
}));

const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

function order(overrides: Partial<OrderWithListing> = {}): OrderWithListing {
  return {
    id: 'order-1',
    listing_id: 'listing-1',
    buyer_id: 'buyer-1',
    seller_id: 'seller-1',
    amount_cents: 13500,
    nessi_fee_cents: 750,
    shipping_cost_cents: 1000,
    quantity: 1,
    shipping_address: {
      name: 'Dana Rivers',
      phone: '555-0100',
      line1: '12 Lake St',
      line2: '',
      city: 'Duluth',
      state: 'MN',
      zip: '55812',
    },
    fulfillment_method: 'shipping',
    status: 'paid',
    escrow_status: 'held',
    carrier: null,
    tracking_number: null,
    shipped_at: null,
    delivered_at: null,
    buyer_accepted_at: null,
    verification_deadline: null,
    released_at: null,
    release_claimed_at: null,
    created_at: ago(1),
    listing: { title: 'Shimano Stradic', cover_photo_url: null },
    buyer: { first_name: 'Dana', last_name: 'Rivers', avatar_url: null },
    seller: { first_name: 'Tom', last_name: 'B', avatar_url: null, stripe_account_id: null },
    ...overrides,
  } as OrderWithListing;
}

const noop = () => {};

afterEach(() => {
  cleanup();
  showToast.mockClear();
});

describe('SellerOrderPanel', () => {
  it('the Item region has one named link to the listing and no nameless photo link', () => {
    const { container } = render(
      <SellerOrderPanel
        order={order()}
        payoutsReady={false}
        onClose={noop}
        onShip={noop}
        onMarkPickedUp={noop}
      />,
    );
    const item = screen.getByRole('region', { name: 'Item' });
    for (const a of Array.from(item.querySelectorAll('a'))) {
      expect(a.textContent?.trim() || a.getAttribute('aria-label')).toBeTruthy();
    }
    expect(container.querySelectorAll('a[href="/listing/listing-1"]')).toHaveLength(1);
  });

  it('shows the full ship-to address, recipient and phone included', () => {
    render(
      <SellerOrderPanel
        order={order()}
        payoutsReady={false}
        onClose={noop}
        onShip={noop}
        onMarkPickedUp={noop}
      />,
    );
    const address = screen.getByText('12 Lake St').closest('address')!;
    expect(address).toHaveTextContent('Dana Rivers');
    expect(address).toHaveTextContent('Duluth, MN 55812');
    expect(address).toHaveTextContent('555-0100');
  });

  it('copies the address as label lines', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(
      <SellerOrderPanel
        order={order()}
        payoutsReady={false}
        onClose={noop}
        onShip={noop}
        onMarkPickedUp={noop}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy Address' }));
    expect(writeText).toHaveBeenCalledWith('Dana Rivers\n12 Lake St\nDuluth, MN 55812\n555-0100');
  });

  it('opens the ship dialog from its primary action', () => {
    const onShip = vi.fn();
    render(
      <SellerOrderPanel
        order={order()}
        payoutsReady={false}
        onClose={noop}
        onShip={onShip}
        onMarkPickedUp={noop}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Mark as Shipped' }));
    expect(onShip).toHaveBeenCalled();
  });

  it('breaks down the money: item, shipping, fee and what the seller receives', () => {
    render(
      <SellerOrderPanel
        order={order()}
        payoutsReady={false}
        onClose={noop}
        onShip={noop}
        onMarkPickedUp={noop}
      />,
    );
    expect(screen.getByText('You Receive').nextSibling).toHaveTextContent('$127.50');
    expect(screen.getByText('Item').nextSibling).toHaveTextContent('$125.00');
    expect(screen.getByText(/Held by Nessi until you ship/)).toBeInTheDocument();
  });

  it('a pickup order shows the arrangement and no address', () => {
    render(
      <SellerOrderPanel
        order={order({ fulfillment_method: 'pickup', shipping_address: null })}
        payoutsReady={false}
        onClose={noop}
        onShip={noop}
        onMarkPickedUp={noop}
      />,
    );
    expect(screen.getByText(/The buyer collects it from you/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy Address' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark as Picked Up' })).toBeInTheDocument();
  });

  it('an older address without recipient or phone still renders', () => {
    expect(
      addressLines({ line1: '1 A St', city: 'Austin', state: 'TX', zip: '78701' } as never),
    ).toEqual(['1 A St', 'Austin, TX 78701']);
  });

  it('once shipping removes "Mark as Shipped", focus lands on the new status heading, not the page', async () => {
    const props = { payoutsReady: false, onClose: noop, onShip: noop, onMarkPickedUp: noop };
    const { rerender } = render(<SellerOrderPanel order={order()} {...props} />);
    // Where the ship dialog hands focus back when it closes.
    const ship = screen.getByRole('button', { name: 'Mark as Shipped' });
    ship.focus();
    // This user acted in the panel (recorded without running the button's own handler).
    fireEvent.click(ship.parentElement!);
    rerender(
      <SellerOrderPanel
        order={order({
          status: 'shipped',
          carrier: 'usps',
          tracking_number: '9400',
          shipped_at: ago(0),
        })}
        {...props}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Mark as Shipped' })).toBeNull();
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      await new Promise<void>((resolve) => setTimeout(resolve, 60));
    });
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveFocus();
  });
});
