/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react';

import type { ListingWithPhotos } from '@/features/listings/types/listing';
import useCreateWizardStore from '@/features/listings/stores/create-wizard-store';
import CreateWizard from '../index';

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  usePathname: () => '/dashboard/listings/new',
  useSearchParams: () => new URLSearchParams(),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const idb = vi.hoisted(() => ({ photos: [] as unknown[] }));
vi.mock('@/libs/indexed-db', () => ({
  idbGetAll: vi.fn(async () => idb.photos),
  idbPut: vi.fn(async () => undefined),
  idbDelete: vi.fn(async () => undefined),
  idbClear: vi.fn(async () => undefined),
}));

const api = vi.hoisted(() => ({
  createListing: vi.fn(),
  updateListing: vi.fn(),
  updateListingStatus: vi.fn(),
  uploadListingPhoto: vi.fn(),
  setListingPhotoOrder: vi.fn(),
}));
vi.mock('@/features/listings/services/listing', () => ({
  createListing: api.createListing,
  updateListing: api.updateListing,
  updateListingStatus: api.updateListingStatus,
}));
vi.mock('@/features/listings/services/listing-photo', () => ({
  uploadListingPhoto: api.uploadListingPhoto,
  setListingPhotoOrder: api.setListingPhotoOrder,
}));

// The buyer-facing card pulls in the watchlist and auth; the preview only needs to render it.
vi.mock('@/features/listings/components/listing-card', () => ({
  default: ({ listing }: { listing: ListingWithPhotos }) => (
    <article data-testid="listing-card">
      {listing.title} · {listing.listing_photos.length} photos
    </article>
  ),
}));

function draft(overrides: Partial<ListingWithPhotos> = {}): ListingWithPhotos {
  return {
    id: 'draft-1',
    status: 'draft',
    title: 'Shimano Stradic FL 2500 spinning reel',
    description: 'A smooth reel that has seen two seasons on the creek.',
    category: 'reels',
    condition: 'good',
    price_cents: 15000,
    shipping_paid_by: 'buyer',
    shipping_price_cents: 1200,
    weight_oz: 20,
    local_pickup: false,
    location_city: null,
    location_state: null,
    attributes: {},
    listing_photos: [
      { id: 'p1', image_url: 'http://s/p1.webp', thumbnail_url: 'http://s/t/p1.webp', position: 0 },
      { id: 'p2', image_url: 'http://s/p2.webp', thumbnail_url: 'http://s/t/p2.webp', position: 1 },
    ],
    ...overrides,
  } as unknown as ListingWithPhotos;
}

beforeEach(() => {
  vi.clearAllMocks();
  idb.photos = [];
  useCreateWizardStore.getState().reset();
  api.updateListing.mockResolvedValue({});
  api.updateListingStatus.mockResolvedValue({});
  api.setListingPhotoOrder.mockResolvedValue({ photos: [] });
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

afterEach(() => cleanup());

describe('resuming a saved draft', () => {
  it('opens on Review with the draft’s stored photos', async () => {
    render(<CreateWizard initialDraft={draft()} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Review' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('listing-card')).toHaveTextContent('2 photos'));
  });

  it('publishes the draft itself — no new listing — keeping its photos', async () => {
    render(<CreateWizard initialDraft={draft()} />);
    await screen.findByRole('heading', { level: 1, name: 'Review' });
    fireEvent.click(screen.getByRole('button', { name: 'Publish listing' }));

    await waitFor(() => expect(api.updateListingStatus).toHaveBeenCalledWith('draft-1', 'active'));
    expect(api.createListing).not.toHaveBeenCalled();
    expect(api.updateListing).toHaveBeenCalledWith('draft-1', expect.any(Object));
    expect(api.setListingPhotoOrder).toHaveBeenCalledWith('draft-1', ['p1', 'p2']);
    expect(nav.push).toHaveBeenCalledWith('/listing/draft-1');
  });

  it('resumes an incomplete draft at its first unfinished step', async () => {
    render(<CreateWizard initialDraft={draft({ price_cents: 0 })} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Pricing' })).toBeInTheDocument();
  });
});

describe('Next never fails silently', () => {
  it('shows inline errors on Category, focuses the first, and announces them', async () => {
    render(<CreateWizard initialDraft={draft({ listing_photos: draft().listing_photos })} />);
    await screen.findByRole('heading', { level: 1, name: 'Review' });
    act(() => {
      useCreateWizardStore.setState({ step: 2, category: null, condition: null });
    });
    await screen.findByRole('heading', { level: 1, name: 'Category and condition' });

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    const summary = await screen.findByRole('alert', { name: /fix/i });
    expect(summary).toHaveTextContent('Choose a category');
    expect(summary).toHaveTextContent('Choose a condition');
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getAllByRole('radio', { name: /rods/i })[0]),
    );
    expect(showToast).not.toHaveBeenCalled();
  });
});

describe('a new listing never leaves an orphaned draft', () => {
  it('retries a failed publish on the row it already created', async () => {
    const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
    idb.photos = [
      { id: 'l1', file, position: 0, previewUrl: 'blob:1' },
      { id: 'l2', file, position: 1, previewUrl: 'blob:2' },
    ];
    useCreateWizardStore.setState({
      step: 6,
      category: 'reels',
      condition: 'good',
      title: 'Shimano Stradic FL 2500 spinning reel',
      description: 'A smooth reel that has seen two seasons on the creek.',
      priceCents: 15000,
      shippingPreference: 'ship',
      shippingPaidBy: 'buyer',
      weightOz: 20,
      shippingPriceCents: 1200,
    });
    api.createListing.mockResolvedValue({ id: 'new-1' });
    let n = 0;
    api.uploadListingPhoto.mockImplementation(async () => ({ photo: { id: `up-${++n}` } }));
    api.updateListingStatus.mockRejectedValueOnce(new Error('network')).mockResolvedValue({});

    render(<CreateWizard />);
    await screen.findByRole('heading', { level: 1, name: 'Review' });
    fireEvent.click(screen.getByRole('button', { name: 'Publish listing' }));
    expect(await screen.findByText(/publishing failed/i)).toBeInTheDocument();
    expect(showToast).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Publish listing' }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/listing/new-1'));
    expect(api.createListing).toHaveBeenCalledTimes(1);
    expect(api.updateListing).toHaveBeenCalledWith('new-1', expect.any(Object));
  });
});

describe('errors clear as each field becomes valid (verify-seller #2)', () => {
  const summary = () => screen.queryByRole('alert', { name: /fix/i });

  async function openAt(
    step: number,
    state: Partial<ReturnType<typeof useCreateWizardStore.getState>>,
  ) {
    render(<CreateWizard initialDraft={draft()} />);
    await screen.findByRole('heading', { level: 1, name: 'Review' });
    act(() => {
      useCreateWizardStore.setState({ step, ...state });
    });
  }

  it('Photos: the count error goes once there are enough photos', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:new');
    render(<CreateWizard initialDraft={draft({ listing_photos: [draft().listing_photos[0]] })} />);
    await screen.findByRole('heading', { level: 1, name: 'Photos' });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText(/you have 1\./i)).toBeInTheDocument();

    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(['x'], 'b.jpg', { type: 'image/jpeg' });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => expect(screen.queryAllByText(/add at least 2 photos/i)).toHaveLength(0));
    expect(summary()).toBeNull();
  });

  it('Category: choosing a category clears its error and leaves the condition error', async () => {
    await openAt(2, { category: null, condition: null });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByRole('alert', { name: /fix/i });
    act(() => useCreateWizardStore.getState().setField('category', 'reels'));
    await waitFor(() => expect(summary()).not.toHaveTextContent('Choose a category'));
    expect(summary()).toHaveTextContent('Choose a condition');
    act(() => useCreateWizardStore.getState().setField('condition', 'good'));
    await waitFor(() => expect(summary()).toBeNull());
  });

  it('Details: a long-enough title clears the title error', async () => {
    await openAt(3, { title: 'Short' });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(summary()).toHaveTextContent('Title must be at least 10'));
    act(() => useCreateWizardStore.getState().setField('title', 'Shimano Stradic FL 2500'));
    await waitFor(() => expect(summary()).toBeNull());
  });

  it('Pricing: entering $48 clears "Price must be at least $1.00"', async () => {
    await openAt(4, { priceCents: 50 });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(summary()).toHaveTextContent('Price must be at least $1.00'));
    fireEvent.change(screen.getByLabelText(/price/i, { selector: 'input' }), {
      target: { value: '48' },
    });
    await waitFor(() => expect(summary()).toBeNull());
    await waitFor(() => expect(screen.queryByText(/price must be at least/i)).toBeNull());
  });

  it('Shipping: a filled shipping price clears its error', async () => {
    await openAt(5, { shippingPaidBy: 'buyer', shippingPriceCents: 0, weightOz: 20 });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
      expect(summary()).toHaveTextContent('Add what the buyer pays for shipping'),
    );
    act(() => useCreateWizardStore.getState().setField('shippingPriceCents', 950));
    await waitFor(() => expect(summary()).toBeNull());
    expect(screen.queryByText('Add what the buyer pays for shipping')).toBeNull();
  });
});
