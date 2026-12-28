/// <reference types="@testing-library/jest-dom" />
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

const cart = vi.hoisted(() => ({ inCart: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({ user: null, isAuthenticated: false, isLoading: false }),
}));
vi.mock('@/features/cart/hooks/use-cart', () => ({ useCart: () => ({ data: [] }) }));
vi.mock('@/features/cart/hooks/use-guest-cart', () => ({
  useGuestCart: () => ({ isInCart: () => cart.inCart }),
}));
// The real button owns adding, its busy state and its toasts; here it is the control it renders.
vi.mock('@/features/cart/components/add-to-cart-button', () => ({
  default: () => <button type="button">Add to cart</button>,
}));
vi.mock('@/components/media/photo', () => ({ default: () => <span data-testid="thumb" /> }));

import StickyBuyBar from '../index';
import { FLIP_HOLD_MS } from '../use-bar-visibility';

/** A stand-in `IntersectionObserver`: the test says what each observed element measures. */
class FakeObserver {
  static all: FakeObserver[] = [];
  targets: Element[] = [];
  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    FakeObserver.all.push(this);
  }
  observe(target: Element) {
    this.targets.push(target);
  }
  unobserve() {}
  disconnect() {
    this.targets = [];
  }
  takeRecords() {
    return [];
  }
}

function report(target: Element, entry: Partial<IntersectionObserverEntry>) {
  const observer = FakeObserver.all.find((o) => o.targets.includes(target));
  if (!observer) throw new Error('Nothing observes that element');
  act(() => {
    observer.callback(
      [{ target, ...entry } as IntersectionObserverEntry],
      observer as unknown as IntersectionObserver,
    );
  });
}

/** How much of the in-flow action is on screen: 1 is all of it, 0 none. */
function actionVisible(ratio: number) {
  report(screen.getByTestId('in-flow'), { intersectionRatio: ratio, isIntersecting: ratio > 0 });
}

/** Whether the page's `<main>` has ended above the viewport's bottom edge (the footer is up). */
function pageEnded(ended: boolean) {
  report(screen.getByRole('main'), {
    isIntersecting: !ended,
    boundingClientRect: { bottom: ended ? 500 : 2000 } as DOMRectReadOnly,
    rootBounds: { bottom: 800 } as DOMRectReadOnly,
  });
}

function holdPasses() {
  act(() => {
    vi.advanceTimersByTime(FLIP_HOLD_MS);
  });
}

const listing = {
  id: 'l-1',
  title: 'Shimano Stella 4000',
  seller_id: 'seller-1',
  shop_id: null,
  price_cents: 45000,
  listing_photos: [{ image_url: 'https://example.com/a.webp', thumbnail_url: null }],
  cover_photo_url: null,
  shipping_paid_by: 'seller',
  shipping_price_cents: null,
  local_pickup: false,
  location_city: null,
  location_state: null,
} as unknown as ListingWithPhotos;

type BarProps = Partial<React.ComponentProps<typeof StickyBuyBar>>;

/** The page in miniature: the in-flow action inside `<main>`, and the bar that stands in for it. */
function Page(props: BarProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <main>
      <div ref={setAnchor} data-testid="in-flow">
        <button type="button">In-flow action</button>
      </div>
      <StickyBuyBar anchor={anchor} listing={listing} currentUserId={null} mode="buy" {...props} />
    </main>
  );
}

function bar(name = 'Buy This Item') {
  return screen.getByRole('region', { name, hidden: true });
}

beforeEach(() => {
  cart.inCart = false;
  FakeObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('StickyBuyBar: when it shows', () => {
  it('is mounted out of reach until the in-flow action has been measured', () => {
    render(<Page />);
    expect(bar()).toHaveAttribute('inert');
    expect(bar()).toHaveAttribute('data-state', 'pending');
  });

  it('stays away while the in-flow action is on screen', () => {
    render(<Page />);
    actionVisible(1);
    expect(bar()).toHaveAttribute('inert');
    expect(bar()).toHaveAttribute('data-state', 'hidden');
  });

  it('is there from the first measurement when the in-flow action starts below the fold', () => {
    render(<Page />);
    actionVisible(0);
    expect(bar()).not.toHaveAttribute('inert');
    expect(bar()).toHaveAttribute('data-state', 'shown');
  });

  it('comes in when the in-flow action leaves the screen and goes when it is back', () => {
    render(<Page />);
    actionVisible(1);
    holdPasses();

    actionVisible(0.4);
    expect(bar()).not.toHaveAttribute('inert');
    holdPasses();

    actionVisible(1);
    expect(bar()).toHaveAttribute('inert');
    expect(bar()).toHaveAttribute('data-state', 'hidden');
  });

  it('treats a partly covered in-flow action as out of reach on the first measurement', () => {
    render(<Page />);
    actionVisible(0.9);
    expect(bar()).not.toHaveAttribute('inert');
  });

  it('does not flip on a sliver: between the two thresholds the last answer stands', () => {
    render(<Page />);
    actionVisible(1);
    holdPasses();
    actionVisible(0.9);
    expect(bar()).toHaveAttribute('inert');

    actionVisible(0.5);
    holdPasses();
    actionVisible(0.9);
    expect(bar()).not.toHaveAttribute('inert');
  });

  it('flips once per hold, then takes the latest answer', () => {
    render(<Page />);
    actionVisible(0);
    expect(bar()).not.toHaveAttribute('inert');

    // Back and forth inside the hold: nothing moves.
    actionVisible(1);
    actionVisible(0);
    actionVisible(1);
    expect(bar()).not.toHaveAttribute('inert');

    holdPasses();
    expect(bar()).toHaveAttribute('inert');
  });

  it('measures the in-flow action against the viewport below the top bar', () => {
    document.documentElement.style.scrollPaddingTop = '56px';
    render(<Page />);
    const observer = FakeObserver.all.find((o) =>
      o.targets.includes(screen.getByTestId('in-flow')),
    );
    expect(observer?.options?.rootMargin).toBe('-56px 0px 0px 0px');
    document.documentElement.style.scrollPaddingTop = '';
  });

  it('leaves at the end of the page, where the footer is, and returns above it', () => {
    render(<Page />);
    pageEnded(false);
    actionVisible(0);
    expect(bar()).not.toHaveAttribute('inert');
    holdPasses();

    pageEnded(true);
    expect(bar()).toHaveAttribute('inert');
    holdPasses();

    pageEnded(false);
    expect(bar()).not.toHaveAttribute('inert');
  });
});

describe('StickyBuyBar: focus', () => {
  it('never takes focus when it appears', () => {
    render(<Page />);
    const inFlow = screen.getByRole('button', { name: 'In-flow action' });
    inFlow.focus();
    actionVisible(0);
    expect(inFlow).toHaveFocus();
  });

  it('hands focus to the in-flow action when it leaves with focus inside it', () => {
    render(<Page />);
    actionVisible(0);
    holdPasses();
    screen.getByRole('button', { name: 'Add to cart' }).focus();

    actionVisible(1);
    expect(bar()).toHaveAttribute('inert');
    expect(screen.getByRole('button', { name: 'In-flow action' })).toHaveFocus();
  });

  it('keeps the document scroll padding that stops focus landing under it', () => {
    render(<Page />);
    expect(bar()).toHaveAttribute('data-action-bar', 'lg');
  });
});

describe('StickyBuyBar: what it holds', () => {
  it('shows the price, the shipping line and Add to cart', () => {
    render(<Page />);
    actionVisible(0);
    expect(bar()).toHaveTextContent('$450');
    expect(bar()).toHaveTextContent('Free Shipping');
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeInTheDocument();
    expect(screen.getByTestId('thumb')).toBeInTheDocument();
  });

  it('follows the cart: "In Your Cart" and a link to the cart, named as the in-flow link is', () => {
    const { rerender } = render(<Page />);
    actionVisible(0);
    expect(screen.queryByRole('link')).toBeNull();

    cart.inCart = true;
    rerender(<Page />);
    const link = screen.getByRole('link', { name: 'In Your Cart · View Cart' });
    expect(link).toHaveAttribute('href', '/cart');
    expect(link).toHaveTextContent('View Cart');
    expect(bar()).toHaveTextContent('In Your Cart');
    expect(bar()).not.toHaveTextContent('Free Shipping');
    expect(screen.queryByRole('button', { name: 'Add to cart' })).toBeNull();
  });

  it('moves focus to the cart link when the pressed Add to cart is replaced by it', () => {
    const { rerender } = render(<Page />);
    actionVisible(0);
    const add = screen.getByRole('button', { name: 'Add to cart' });
    add.focus();
    fireEvent.click(add);

    cart.inCart = true;
    rerender(<Page />);
    expect(screen.getByRole('link', { name: 'In Your Cart · View Cart' })).toHaveFocus();
  });

  it('is floating chrome outside <main>, so the page itself holds one Add to cart', () => {
    render(<Page />);
    actionVisible(0);
    expect(screen.getByRole('main')).not.toContainElement(bar());
  });

  it('strikes the previous price when the listing has dropped', () => {
    render(<Page previousPriceCents={52000} />);
    expect(bar()).toHaveTextContent('Was $520');
  });

  it('shows no previous price that was not higher', () => {
    render(<Page previousPriceCents={45000} />);
    expect(bar()).not.toHaveTextContent('Was');
  });

  it("gives the listing's seller Edit Listing and no cart control", () => {
    render(<Page mode="own" />);
    actionVisible(0);
    const own = bar('Your Listing');
    expect(own).not.toHaveAttribute('inert');
    expect(screen.getByRole('link', { name: 'Edit Listing' })).toHaveAttribute(
      'href',
      '/dashboard/listings/l-1/edit',
    );
    expect(screen.queryByRole('button', { name: 'Add to cart' })).toBeNull();
  });
});
