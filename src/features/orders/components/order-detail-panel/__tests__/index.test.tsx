/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import OrderDetailPanel from '../index';
import type { OrderWithListing } from '@/features/orders/types/order';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next/image', () => ({
  default: ({ alt }: { alt?: string }) => <span role="img" aria-label={alt ?? ''} />,
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
const { mutation } = vi.hoisted(() => ({
  mutation: () => ({ mutate: () => {}, isPending: false }),
}));
vi.mock('@/features/orders/hooks/use-accept-order', () => ({ useAcceptOrder: mutation }));
vi.mock('@/features/orders/hooks/use-confirm-delivery', () => ({ useConfirmDelivery: mutation }));
vi.mock('@/features/messaging/hooks/use-create-thread', () => ({ useCreateThread: mutation }));
vi.mock('@/features/orders/hooks/use-report-problem', () => ({ useReportProblem: mutation }));
vi.mock('@/features/reviews/components/leave-review', () => ({ default: () => null }));

const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

function order(overrides: Partial<OrderWithListing> = {}): OrderWithListing {
  return {
    id: 'order-1',
    listing_id: 'listing-1',
    buyer_id: 'buyer-1',
    seller_id: 'seller-1',
    amount_cents: 13500,
    shipping_cost_cents: 0,
    quantity: 1,
    shipping_address: null,
    fulfillment_method: 'pickup',
    status: 'paid',
    escrow_status: 'held',
    carrier: null,
    tracking_number: null,
    shipped_at: null,
    delivered_at: null,
    buyer_accepted_at: null,
    verification_deadline: null,
    released_at: null,
    created_at: ago(1),
    listing: {
      title: 'Old Town kayak',
      cover_photo_url: null,
      location_city: 'Lyons',
      location_state: 'CO',
      shop: { shop_name: 'Gulfside Salt Co.', slug: 'gulfside' },
    },
    buyer: null,
    seller: {
      first_name: 'Lucia',
      last_name: 'Ortega',
      avatar_url: null,
      slug: 'lucia',
      stripe_account_id: null,
    },
    ...overrides,
  } as OrderWithListing;
}

afterEach(cleanup);

describe('OrderDetailPanel (buyer)', () => {
  it('the Item region has one named link to the listing and no nameless photo link', () => {
    const { container } = render(<OrderDetailPanel order={order()} onClose={() => {}} />);
    const item = screen.getByRole('region', { name: 'Item' });
    for (const a of Array.from(item.querySelectorAll('a'))) {
      expect(a.textContent?.trim() || a.getAttribute('aria-label')).toBeTruthy();
    }
    expect(container.querySelectorAll('a[href="/listing/listing-1"]')).toHaveLength(1);
  });

  it('names and links the shop that sold it, never its owner', () => {
    render(<OrderDetailPanel order={order()} onClose={() => {}} />);
    const link = screen.getByRole('link', { name: 'Gulfside Salt Co.' });
    expect(link).toHaveAttribute('href', '/shop/gulfside');
    expect(screen.queryByText(/Lucia Ortega/)).not.toBeInTheDocument();
  });

  it('says where a pickup is, by area only', () => {
    render(<OrderDetailPanel order={order()} onClose={() => {}} />);
    expect(screen.getByText(/Pickup in Lyons, CO/)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Arrange the pickup with Gulfside Salt Co.' }),
    ).toBeInTheDocument();
  });

  it('a completed pickup no longer asks to arrange it or says payment is held', () => {
    render(
      <OrderDetailPanel
        order={order({
          status: 'released',
          escrow_status: 'released',
          delivered_at: ago(2),
          buyer_accepted_at: ago(2),
          released_at: ago(2),
        })}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Complete' })).toBeInTheDocument();
    expect(screen.queryByText(/arrange/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/held/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Message/ })).not.toBeInTheDocument();
  });

  it('marks every step done on a finished order, each date once', () => {
    render(
      <OrderDetailPanel
        order={order({
          fulfillment_method: 'shipping',
          status: 'released',
          escrow_status: 'released',
          shipped_at: ago(5),
          delivered_at: ago(3),
          released_at: ago(2),
        })}
        onClose={() => {}}
      />,
    );
    const progress = screen.getByRole('list', { name: 'Order progress' });
    expect(progress.querySelector('[aria-current="step"]')).toBeNull();
    expect(progress.querySelectorAll('time')).toHaveLength(4);
  });

  it('tells a buyer from day one when a stalled order can be reported', () => {
    render(
      <OrderDetailPanel order={order({ fulfillment_method: 'shipping' })} onClose={() => {}} />,
    );
    expect(
      screen.getByText(/If it hasn’t shipped by .+, you can report it here\./),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Report it' })).not.toBeInTheDocument();
  });

  it('offers the report once the seller has had 5 days', () => {
    render(
      <OrderDetailPanel
        order={order({ fulfillment_method: 'shipping', created_at: ago(6) })}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Report it' })).toBeInTheDocument();
  });

  it('after "It arrived" removes the button, focus lands on the new status heading, not the page', async () => {
    const shipped = order({
      fulfillment_method: 'shipping',
      status: 'shipped',
      carrier: 'usps',
      tracking_number: '9400',
      shipped_at: ago(1),
    });
    const { rerender } = render(<OrderDetailPanel order={shipped} onClose={() => {}} />);
    const arrived = screen.getByRole('button', { name: 'It arrived' });
    arrived.focus();
    // This user acted in the panel (recorded without running the button's own handler).
    fireEvent.click(arrived.parentElement!);
    rerender(
      <OrderDetailPanel
        order={{
          ...shipped,
          status: 'delivered',
          delivered_at: ago(0),
          verification_deadline: new Date(Date.now() + 3 * DAY).toISOString(),
        }}
        onClose={() => {}}
      />,
    );
    expect(screen.queryByRole('button', { name: 'It arrived' })).toBeNull();
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      await new Promise<void>((resolve) => setTimeout(resolve, 60));
    });
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveFocus();
  });
});
