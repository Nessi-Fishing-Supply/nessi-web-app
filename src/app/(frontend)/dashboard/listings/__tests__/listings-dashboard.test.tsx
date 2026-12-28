/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within, waitFor } from '@testing-library/react';

import type { SellerListing } from '@/features/listings/types/listing';
import { FetchError } from '@/libs/fetch-error';
import ListingsDashboard from '../listings-dashboard';

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/dashboard/listings',
  useSearchParams: () => new URLSearchParams(),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const authState = vi.hoisted(() => ({ isAuthenticated: true, isLoading: false }));
vi.mock('@/features/auth/context', () => ({ useAuth: () => ({ ...authState }) }));

const hooks = vi.hoisted(() => ({
  listings: [] as SellerListing[],
  updateStatus: vi.fn(),
  deleteListing: vi.fn(),
  duplicate: vi.fn(),
  updateListing: vi.fn(),
}));

vi.mock('@/features/listings/hooks/use-listings', () => ({
  useSellerListings: () => ({ data: hooks.listings, isLoading: false }),
  useDuplicateListing: () => ({ mutate: hooks.duplicate, isPending: false }),
  useUpdateListingStatus: () => ({ mutate: hooks.updateStatus, isPending: false }),
  useDeleteListing: () => ({ mutate: hooks.deleteListing, isPending: false }),
  useUpdateListing: () => ({ mutate: hooks.updateListing, isPending: false }),
}));

const DAY_MS = 24 * 60 * 60 * 1000;

function make(overrides: Partial<SellerListing> = {}): SellerListing {
  return {
    id: 'listing-1',
    title: 'Shimano Stradic FL 2500',
    description: 'A smooth reel that has seen two seasons on the creek.',
    status: 'active',
    price_cents: 15000,
    category: 'reels',
    condition: 'good',
    shipping_paid_by: 'buyer',
    shipping_price_cents: 1200,
    weight_oz: 20,
    local_pickup: false,
    view_count: 4,
    watcher_count: 1,
    cover_photo_url: null,
    listing_photos: [],
    published_at: new Date(Date.now() - 3 * DAY_MS).toISOString(),
    created_at: new Date(Date.now() - 4 * DAY_MS).toISOString(),
    updated_at: new Date(Date.now() - DAY_MS).toISOString(),
    hold_until: null,
    ...overrides,
  } as unknown as SellerListing;
}

beforeEach(() => {
  vi.clearAllMocks();
  authState.isAuthenticated = true;
  authState.isLoading = false;
  hooks.listings = [make()];
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

afterEach(() => cleanup());

async function openMenu(title = 'Shimano Stradic FL 2500') {
  fireEvent.click(screen.getByRole('button', { name: `Actions for ${title}` }));
  return screen.findByRole('dialog', { name: title });
}

describe('while the session resolves', () => {
  it('never tells a member to sign in; the page renders as normal', () => {
    authState.isAuthenticated = false;
    authState.isLoading = true;
    render(<ListingsDashboard />);
    expect(screen.queryByText(/sign in to see your listings/i)).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('a visitor known to be signed out is told to sign in', () => {
    authState.isAuthenticated = false;
    render(<ListingsDashboard />);
    expect(screen.getByText(/sign in to see your listings/i)).toBeInTheDocument();
  });
});

describe('listing actions menu → dialogs', () => {
  it('Mark as Sold opens its dialog and confirms through the status mutation', async () => {
    render(<ListingsDashboard />);
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole('button', { name: /mark as sold/i }));

    const dialog = await screen.findByRole('dialog', { name: /mark as sold/i });
    fireEvent.change(within(dialog).getByLabelText(/what did it sell for/i), {
      target: { value: '140' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /^mark as sold$/i }));

    expect(hooks.updateStatus).toHaveBeenCalledWith(
      { id: 'listing-1', status: 'sold', sold_price_cents: 14000 },
      expect.any(Object),
    );
  });

  it('Delete opens the confirmation and deletes on confirm', async () => {
    render(<ListingsDashboard />);
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole('button', { name: /^delete$/i }));

    const dialog = await screen.findByRole('alertdialog', { name: /delete this listing/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /^delete listing$/i }));

    expect(hooks.deleteListing).toHaveBeenCalledWith('listing-1', expect.any(Object));
  });

  it('the swipe Delete goes straight to the confirmation', async () => {
    render(<ListingsDashboard />);
    // The swipe panel is inert until revealed; its button is still in the DOM.
    const swipeDelete = document.querySelector<HTMLButtonElement>('[data-swipe-action="delete"]');
    expect(swipeDelete).not.toBeNull();
    fireEvent.click(swipeDelete!);

    expect(await screen.findByRole('alertdialog', { name: /delete this listing/i })).toBeVisible();
  });

  it('shows the server reason inside the dialog when a hold refuses the change', async () => {
    const reason = 'A buyer is checking out with this right now. Try again in a few minutes.';
    hooks.deleteListing.mockImplementation((_id, opts) =>
      opts.onError(new FetchError(reason, 409)),
    );
    render(<ListingsDashboard />);
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole('button', { name: /^delete$/i }));
    const dialog = await screen.findByRole('alertdialog', { name: /delete this listing/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /^delete listing$/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(reason);
  });

  it('Deactivate closes the menu and archives the listing', async () => {
    render(<ListingsDashboard />);
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole('button', { name: /deactivate/i }));

    expect(hooks.updateStatus).toHaveBeenCalledWith(
      { id: 'listing-1', status: 'archived' },
      expect.any(Object),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Shimano Stradic FL 2500' })).toBeNull(),
    );
  });
});

describe('a listing under a checkout hold', () => {
  const holdUntil = new Date(Date.now() + 8 * 60 * 1000).toISOString();

  beforeEach(() => {
    hooks.listings = [make({ status: 'reserved', hold_until: holdUntil })];
  });

  it('says a buyer is checking out and counts as active', () => {
    render(<ListingsDashboard />);
    expect(screen.getByText(/a buyer is checking out\. held until/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^active\b/i })).toHaveTextContent('1');
  });

  it('keeps the blocked actions in the menu, disabled, with the reason', async () => {
    render(<ListingsDashboard />);
    const menu = await openMenu();
    expect(within(menu).getByRole('button', { name: /mark as sold/i })).toBeDisabled();
    expect(within(menu).getByRole('button', { name: /deactivate/i })).toBeDisabled();
    expect(within(menu).getByRole('button', { name: /^delete$/i })).toBeDisabled();
    expect(within(menu).getByText(/a buyer is checking out/i)).toBeInTheDocument();
  });
});

describe('search and sort', () => {
  beforeEach(() => {
    hooks.listings = [
      make({ id: 'a', title: 'Sage X fly rod', price_cents: 90000 }),
      make({ id: 'b', title: 'Abu Garcia Revo', price_cents: 12000 }),
    ];
  });

  it('filters by title', () => {
    render(<ListingsDashboard />);
    fireEvent.change(screen.getByRole('searchbox', { name: /search your listings/i }), {
      target: { value: 'revo' },
    });
    expect(screen.queryByText('Sage X fly rod')).toBeNull();
    expect(screen.getByText('Abu Garcia Revo')).toBeInTheDocument();
  });

  it('sorts by price', () => {
    render(<ListingsDashboard />);
    fireEvent.change(screen.getByRole('combobox', { name: /sort/i }), {
      target: { value: 'price_low' },
    });
    const titles = screen
      .getAllByRole('link')
      .map((a) => a.textContent)
      .filter((t) => t === 'Sage X fly rod' || t === 'Abu Garcia Revo');
    expect(titles).toEqual(['Abu Garcia Revo', 'Sage X fly rod']);
  });
});
