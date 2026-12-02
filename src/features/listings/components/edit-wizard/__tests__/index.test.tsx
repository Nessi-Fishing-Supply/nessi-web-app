/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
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
  description: 'Lightly used',
  brand: 'Sage',
  model: 'X',
  category: 'rods',
  condition: 'like_new',
  price_cents: 45000,
  quantity: 1,
  shipping_paid_by: 'buyer',
  shipping_price_cents: null,
  weight_oz: 16,
  status: 'active',
  is_visible: true,
  cover_photo_url: null,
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
  listing_photos: [],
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
    expect(useEditWizardStore.getState().step).toBe(2);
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
