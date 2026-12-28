/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { EARLY_ACTION_SCRIPT } from '@/features/shell/early-actions/capture-script';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import ListingDetail from '../listing-detail';

const authState = vi.hoisted(() => ({
  user: null as { id: string } | null,
  isLoading: true,
}));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const createThread = vi.hoisted(() => vi.fn());
vi.mock('@/features/messaging/hooks/use-create-thread', () => ({
  useCreateThread: () => ({ mutate: createThread, isPending: false }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/listing/l-1',
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('@/features/listings/hooks/use-listings', () => ({
  useIncrementViewCount: () => ({ mutate: vi.fn() }),
  useDuplicateListing: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/recently-viewed/utils/recently-viewed', () => ({
  addRecentlyViewed: vi.fn(),
}));

// Children with their own data needs are out of scope here; the offer sheet reports when it opens.
const { Empty } = vi.hoisted(() => ({ Empty: () => null }));
vi.mock('@/features/flags/components/flag-trigger', () => ({ default: Empty }));
vi.mock('@/features/listings/components/photo-gallery', () => ({ default: Empty }));
vi.mock('@/components/layout/photo-viewer', () => ({ default: Empty }));
vi.mock('@/features/listings/components/seller-strip', () => ({ default: Empty }));
vi.mock('@/features/listings/components/share-button', () => ({ default: Empty }));
vi.mock('@/features/listings/components/similar-items-strip', () => ({ default: Empty }));
vi.mock('@/features/listings/components/more-from-seller-strip', () => ({ default: Empty }));
vi.mock('@/features/cart/components/add-to-cart-button', () => ({ default: Empty }));
vi.mock('@/features/listings/components/sticky-buy-bar', () => ({ default: Empty }));
vi.mock('@/features/watchlist/components/watch-button', () => ({ default: Empty }));
vi.mock('@/features/messaging/components/offer-sheet', () => ({
  default: ({ isOpen, listingImageUrl }: { isOpen: boolean; listingImageUrl?: string | null }) =>
    isOpen ? (
      <div role="dialog" aria-label="Make an Offer sheet" data-photo={listingImageUrl ?? ''} />
    ) : null,
}));

const COVER_PHOTO =
  'http://127.0.0.1:54321/storage/v1/object/public/listing-images/seller-1/l-1/cover.webp';

const listing = {
  id: 'l-1',
  title: 'Shimano Stella 4000',
  seller_id: 'seller-1',
  shop_id: null,
  status: 'active',
  price_cents: 45000,
  quantity: 1,
  category: 'reels',
  condition: 'like_new',
  attributes: {},
  listing_photos: [],
  cover_photo_url: COVER_PHOTO,
  description: null,
  brand: null,
  model: null,
  location_city: null,
  location_state: null,
  published_at: null,
  created_at: '2026-11-01T00:00:00Z',
  watcher_count: 0,
  shipping_paid_by: 'buyer',
} as unknown as ListingWithPhotos;

function renderPage() {
  return render(
    <ListingDetail
      listing={listing}
      seller={{ type: 'member', first_name: 'Dana', last_name: 'Reed' } as never}
      currentUserId={null}
    />,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = true;
  useAuthModalStore.getState().reset();
});

describe('ListingDetail member actions before the session is known', () => {
  it('Make an Offer from a signed-in member opens the offer sheet, never the sign-in sheet', async () => {
    const { rerender } = renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Make an Offer' }));
    expect(useAuthModalStore.getState().modal).toBeNull();

    authState.isLoading = false;
    authState.user = { id: 'buyer-1' };
    rerender(
      <ListingDetail
        listing={listing}
        seller={{ type: 'member', first_name: 'Dana', last_name: 'Reed' } as never}
        currentUserId={null}
      />,
    );

    expect(useAuthModalStore.getState().modal).toBeNull();
    // The sheet's code loads on demand (next/dynamic), so it appears a tick after the tap.
    const sheet = await screen.findByRole('dialog', { name: 'Make an Offer sheet' });
    // The sheet is handed the listing's cover photo, so it can show it beside the title.
    expect(sheet).toHaveAttribute('data-photo', COVER_PHOTO);
  });

  it('Message Seller from a signed-in member opens the conversation, never the sign-in sheet', () => {
    const { rerender } = renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Message Seller' }));
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(createThread).not.toHaveBeenCalled();

    authState.isLoading = false;
    authState.user = { id: 'buyer-1' };
    rerender(
      <ListingDetail
        listing={listing}
        seller={{ type: 'member', first_name: 'Dana', last_name: 'Reed' } as never}
        currentUserId={null}
      />,
    );

    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(createThread).toHaveBeenCalledTimes(1);
    expect(createThread).toHaveBeenCalledWith(
      expect.objectContaining({ participantIds: ['buyer-1', 'seller-1'], listingId: 'l-1' }),
    );
  });

  it('Make an Offer from a visitor who turns out to be a guest opens the offer gate once', () => {
    const { rerender } = renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Make an Offer' }));

    authState.isLoading = false;
    rerender(
      <ListingDetail
        listing={listing}
        seller={{ type: 'member', first_name: 'Dana', last_name: 'Reed' } as never}
        currentUserId={null}
      />,
    );

    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('login');
    expect(s.reason).toBe('make-offer');
    expect(s.subject).toBe('Shimano Stella 4000');
    expect(screen.queryByRole('dialog', { name: 'Make an Offer sheet' })).toBeNull();
  });

  it('a known guest is gated immediately', () => {
    authState.isLoading = false;
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Message Seller' }));
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('login');
    expect(s.reason).toBe('message-seller');
    expect(createThread).not.toHaveBeenCalled();
  });
});

describe('ListingDetail: a tap made before the page is interactive', () => {
  it('is kept, shown as pressed, and opens the offer sheet once the page hydrates', async () => {
    window.history.replaceState(null, '', '/listing/l-1');
    delete (window as Window & { __nessiEarly?: unknown }).__nessiEarly;
    new Function(EARLY_ACTION_SCRIPT)();

    const page = (
      <ListingDetail
        listing={listing}
        seller={{ type: 'member', first_name: 'Dana', last_name: 'Reed' } as never}
        currentUserId={null}
      />
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(page);
    document.body.appendChild(container);

    // The server paint: nothing inert, so the tap lands, and it is marked as taken.
    const offer = screen.getByRole('button', { name: 'Make an Offer' });
    expect(container.querySelector('[inert]')).toBeNull();
    fireEvent.click(offer);
    expect(offer).toHaveAttribute('data-early-pressed', 'true');

    // Hydration, then the session resolves as a signed-in member: the offer sheet, never sign-in.
    authState.isLoading = false;
    authState.user = { id: 'buyer-1' };
    render(page, { container, hydrate: true });
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(await screen.findByRole('dialog', { name: 'Make an Offer sheet' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Make an Offer' })).not.toHaveAttribute(
      'data-early-action',
    );
    container.remove();
  });
});
