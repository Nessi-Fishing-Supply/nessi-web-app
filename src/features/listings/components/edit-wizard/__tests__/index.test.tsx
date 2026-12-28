/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import { FetchError } from '@/libs/fetch-error';
import useEditWizardStore from '@/features/listings/stores/edit-wizard-store';
import EditWizard from '../index';

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: nav.back }),
  usePathname: () => '/dashboard/listings/listing-1/edit',
  useSearchParams: () => new URLSearchParams(),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const updateListing = vi.hoisted(() => vi.fn());
vi.mock('@/features/listings/services/listing', () => ({ updateListing }));

const photoApi = vi.hoisted(() => ({ uploadListingPhoto: vi.fn(), setListingPhotoOrder: vi.fn() }));
vi.mock('@/features/listings/services/listing-photo', () => photoApi);

// The step bodies pull in forms, selectors and pricing maths covered by their own tests;
// this test is about the wizard chrome (header / footer actions).
vi.mock('@/features/listings/components/create-wizard/steps/category-condition-step', () => ({
  default: () => <p>Category step</p>,
}));
vi.mock('@/features/listings/components/create-wizard/steps/details-step', () => ({
  default: () => <p>Details step</p>,
}));
vi.mock('@/features/listings/components/create-wizard/steps/pricing-step', () => ({
  default: () => <p>Pricing step</p>,
}));
vi.mock('@/features/listings/components/create-wizard/steps/shipping-step', () => ({
  default: () => <p>Shipping step</p>,
}));
vi.mock('@/features/listings/components/create-wizard/steps/review-step', () => ({
  default: () => <p>Review step</p>,
}));

const listing: ListingWithPhotos = {
  id: 'listing-1',
  is_featured: false,
  attributes: {},
  local_pickup: false,
  seller_id: 'user-1',
  member_id: 'user-1',
  shop_id: null,
  title: 'Sage X 9ft 5wt',
  description: 'Lightly used, one season, no nicks in the blank.',
  brand: 'Sage',
  model: 'X',
  category: 'rods',
  condition: 'like_new',
  price_cents: 45000,
  quantity: 1,
  shipping_paid_by: 'buyer',
  shipping_price_cents: 1200,
  weight_oz: 16,
  status: 'active',
  is_visible: true,
  cover_photo_url: null,
  cover_focal_x: 50,
  cover_focal_y: 50,
  location_city: null,
  location_state: null,
  favorite_count: 0,
  inquiry_count: 0,
  view_count: 0,
  watcher_count: 0,
  search_vector: null,
  published_at: '2026-08-01T00:00:00.000Z',
  sold_at: null,
  created_at: '2026-08-01T00:00:00.000Z',
  updated_at: '2026-08-01T00:00:00.000Z',
  deleted_at: null,
  listing_photos: [
    {
      id: 'p1',
      listing_id: 'listing-1',
      image_url: 'http://s/p1',
      thumbnail_url: null,
      position: 0,
      created_at: '',
      focal_x: 50,
      focal_y: 50,
    },
    {
      id: 'p2',
      listing_id: 'listing-1',
      image_url: 'http://s/p2',
      thumbnail_url: null,
      position: 1,
      created_at: '',
      focal_x: 50,
      focal_y: 50,
    },
    {
      id: 'p3',
      listing_id: 'listing-1',
      image_url: 'http://s/p3',
      thumbnail_url: null,
      position: 2,
      created_at: '',
      focal_x: 50,
      focal_y: 50,
    },
  ],
};

const originalReset = useEditWizardStore.getState().reset;

function renderWizard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return render(<EditWizard listing={listing} />, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  useEditWizardStore.setState({ reset: originalReset });
  originalReset();
});

describe('EditWizard — Cancel', () => {
  it('hydrates the store from the listing on mount', () => {
    renderWizard();
    expect(useEditWizardStore.getState().title).toBe('Sage X 9ft 5wt');
    expect(useEditWizardStore.getState().step).toBe(1);
  });

  it('opens on Photos with every section of the published listing marked done', () => {
    renderWizard();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Edit: Photos');
    for (const label of ['Category', 'Details', 'Pricing', 'Review']) {
      expect(
        screen.getByRole('button', { name: new RegExp(`^Go to ${label}, step \\d of 6 — done$`) }),
      ).toBeInTheDocument();
    }
    expect(screen.queryByText(/not started/)).toBeNull();
  });

  it('header Cancel resets the store, then pushes /dashboard/listings — never router.back()', () => {
    const resetSpy = vi.fn(originalReset);
    useEditWizardStore.setState({ reset: resetSpy });
    renderWizard();

    const [headerCancel] = screen.getAllByRole('button', { name: 'Cancel' });
    fireEvent.click(headerCancel);

    expect(resetSpy).toHaveBeenCalledTimes(1);
    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings');
    expect(nav.back).not.toHaveBeenCalled();
    expect(resetSpy.mock.invocationCallOrder[0]).toBeLessThan(nav.push.mock.invocationCallOrder[0]);
    expect(useEditWizardStore.getState().title).toBe('');
  });

  it('footer Cancel takes the same explicit exit', () => {
    renderWizard();
    const cancels = screen.getAllByRole('button', { name: 'Cancel' });
    fireEvent.click(cancels[cancels.length - 1]);

    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings');
    expect(nav.back).not.toHaveBeenCalled();
  });

  it('renders no main landmark of its own (the shell owns it)', () => {
    renderWizard();
    expect(document.querySelector('main')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Edit: /);
  });
});

describe('EditWizard — Save', () => {
  it('saves a removed photo by saving the new order, and nothing else', async () => {
    photoApi.setListingPhotoOrder.mockResolvedValue({ photos: [] });
    if (!document.getElementById('modal-root')) {
      const el = document.createElement('div');
      el.id = 'modal-root';
      document.body.appendChild(el);
    }
    renderWizard();
    fireEvent.click(screen.getByRole('button', { name: 'Delete photo 2' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Save Changes' })[0]);

    await vi.waitFor(() =>
      expect(photoApi.setListingPhotoOrder).toHaveBeenCalledWith('listing-1', ['p1', 'p3']),
    );
    await vi.waitFor(() => expect(nav.push).toHaveBeenCalledWith('/listing/listing-1'));
    expect(updateListing).not.toHaveBeenCalled();
  });

  it('says why when the text is refused, not "try again"', async () => {
    const reason = 'The title has language we don’t allow on Nessi. Change it, then try again.';
    updateListing.mockRejectedValueOnce(new FetchError(reason, 422));
    renderWizard();
    act(() => useEditWizardStore.getState().setField('title', 'Refused words'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Save Changes' })[0]);
    expect(await screen.findByText(reason)).toBeInTheDocument();
  });

  it('keeps the general message for any other failure', async () => {
    updateListing.mockRejectedValueOnce(new FetchError('boom', 500));
    renderWizard();
    act(() => useEditWizardStore.getState().setField('title', 'Fine words'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Save Changes' })[0]);
    expect(await screen.findByText(/Saving failed. Your changes are still here/)).toBeVisible();
  });

  it('stops on the field at fault, inline, instead of a toast', async () => {
    renderWizard();
    act(() => {
      useEditWizardStore.getState().setField('shippingPaidBy', 'buyer');
      useEditWizardStore.getState().setField('shippingPriceCents', 0);
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Save Changes' })[0]);

    expect(await screen.findByRole('alert', { name: /fix/i })).toHaveTextContent(
      'Add what the buyer pays for shipping',
    );
    expect(useEditWizardStore.getState().step).toBe(5);
    expect(showToast).not.toHaveBeenCalled();
    expect(updateListing).not.toHaveBeenCalled();
  });
});

describe('EditWizard — errors clear as each field becomes valid (verify-seller #2)', () => {
  const summary = () => screen.queryByRole('alert', { name: /fix/i });

  async function refuseSaveWith(fields: Record<string, unknown>) {
    renderWizard();
    act(() => {
      for (const [key, value] of Object.entries(fields)) {
        useEditWizardStore.getState().setField(key as never, value as never);
      }
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Save Changes' })[0]);
    await screen.findByRole('alert', { name: /fix/i });
  }

  it('Details: typing a title clears the title error', async () => {
    await refuseSaveWith({ title: '' });
    expect(summary()).toHaveTextContent('Title is required');
    act(() => useEditWizardStore.getState().setField('title', 'Sage X 9ft 5wt fly rod'));
    await vi.waitFor(() => expect(summary()).toBeNull());
  });

  it('Pricing: a valid price clears the price error', async () => {
    await refuseSaveWith({ priceCents: 50 });
    expect(summary()).toHaveTextContent('Price must be at least $1.00');
    act(() => useEditWizardStore.getState().setField('priceCents', 4800));
    await vi.waitFor(() => expect(summary()).toBeNull());
  });

  it('Pricing: an empty price says "Price is required", as the create wizard does', async () => {
    await refuseSaveWith({ priceCents: 0 });
    expect(summary()).toHaveTextContent('Price is required');
    expect(summary()).not.toHaveTextContent('between');
  });

  it('Shipping: clearing the package weight of a buyer-paid listing is refused', async () => {
    await refuseSaveWith({ weightOz: 0 });
    expect(summary()).toHaveTextContent('Add the package weight');
    expect(useEditWizardStore.getState().step).toBe(5);
    expect(updateListing).not.toHaveBeenCalled();
    act(() => useEditWizardStore.getState().setField('weightOz', 20));
    await vi.waitFor(() => expect(summary()).toBeNull());
  });

  it('Shipping: a filled shipping price clears its error', async () => {
    await refuseSaveWith({ shippingPaidBy: 'buyer', shippingPriceCents: 0 });
    act(() => useEditWizardStore.getState().setField('shippingPriceCents', 950));
    await vi.waitFor(() => expect(summary()).toBeNull());
  });

  it('Photos: adding back to two photos clears the count error', async () => {
    if (!document.getElementById('modal-root')) {
      const el = document.createElement('div');
      el.id = 'modal-root';
      document.body.appendChild(el);
    }
    URL.createObjectURL = vi.fn(() => 'blob:new');
    renderWizard();
    for (const n of [3, 2]) {
      fireEvent.click(screen.getByRole('button', { name: `Delete photo ${n}` }));
      fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    }
    fireEvent.click(screen.getAllByRole('button', { name: 'Save Changes' })[0]);
    await screen.findByRole('alert', { name: /fix/i });

    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'b.jpg', { type: 'image/jpeg' })] },
    });
    await vi.waitFor(() => expect(summary()).toBeNull());
  });
});
