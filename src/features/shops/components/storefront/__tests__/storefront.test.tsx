/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import type { ReviewsPage } from '@/features/reviews/types/review';
import type { ShopOwnerProfile } from '@/features/shops/services/shop-server';
import type { Shop } from '@/features/shops/types/shop';
import Storefront from '..';

// The storefront composes client components that each need a session, a query client or a
// router. They are stood in for here; what is under test is which sections the page renders.
const nav = vi.hoisted(() => ({ push: vi.fn(), switchToShop: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: nav.push }) }));
vi.mock('@/features/shell/hooks/use-context-switch', () => ({
  useContextSwitch: () => ({ switchToShop: nav.switchToShop }),
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('@/features/follows', () => ({
  FollowButton: ({ targetName }: { targetName: string }) => (
    <button type="button">Follow {targetName}</button>
  ),
}));
vi.mock('@/features/follows/hooks/use-follower-count', () => ({
  useFollowerCount: () => ({ data: undefined }),
}));
vi.mock('@/features/messaging/components/message-button', () => ({
  default: ({ participantName }: { participantName: string }) => (
    <button type="button">Message {participantName}</button>
  ),
}));
vi.mock('@/features/shops/components/edit-shop-button', () => ({
  default: () => <button type="button">Edit Shop</button>,
}));
vi.mock('@/features/shops/components/shop-listing-controls', () => ({
  default: () => <div data-testid="listing-controls" />,
}));
vi.mock('@/features/flags/components/flag-trigger', () => ({ default: () => null }));
vi.mock('@/features/reviews/components/reviews-section', () => ({
  default: () => (
    <section id="reviews" aria-label="Reviews">
      Reviews go here
    </section>
  ),
}));
vi.mock('@/features/listings/components/listing-card', () => ({
  default: ({
    listing,
    preload,
    layout,
  }: {
    listing: ListingWithPhotos;
    preload?: boolean;
    layout?: string;
  }) => (
    <article data-testid="card" data-preload={preload ? 'true' : 'false'} data-layout={layout}>
      {listing.title}
    </article>
  ),
}));

const OWNER_ID = 'owner-1';

const shop = {
  id: 'shop-1',
  owner_id: OWNER_ID,
  slug: 'osprey-tackle',
  shop_name: 'Osprey Tackle',
  tagline: 'We build what we fish.',
  description: 'Small-batch tackle out of a garage in Livingston, Montana.',
  identity_tags: ['Small batch', 'Montana'],
  avatar_url: 'https://example.test/logo.webp',
  hero_banner_url: 'https://example.test/banner.webp',
  brand_colors: null,
  average_rating: 4.67,
  review_count: 9,
  follower_count: 640,
  total_transactions: 220,
  is_verified: true,
  created_at: '2025-05-07T12:00:00Z',
} as unknown as Shop;

const owner: ShopOwnerProfile = {
  first_name: 'Mara',
  last_name: 'Vance',
  slug: 'mara-vance',
  avatar_url: null,
  bio: null,
  home_state: 'MT',
  years_fishing: 24,
  primary_species: ['trout'],
};

let next = 0;
function listing(overrides: Partial<ListingWithPhotos> = {}): ListingWithPhotos {
  next += 1;
  return {
    id: `listing-${next}`,
    title: `Listing ${next}`,
    category: 'reels',
    watcher_count: 0,
    created_at: '2026-01-01T00:00:00Z',
    published_at: null,
    cover_photo_url: null,
    local_pickup: false,
    location_city: 'Livingston',
    location_state: 'MT',
    shipping_paid_by: 'buyer',
    price_cents: 1000,
    listing_photos: [{ id: `p${next}`, image_url: `https://example.test/${next}.webp` }],
    ...overrides,
  } as unknown as ListingWithPhotos;
}

const many = (count: number, overrides: Partial<ListingWithPhotos> = {}) =>
  Array.from({ length: count }, () => listing(overrides));

const noReviews: ReviewsPage = { reviews: [], total: 0, nextOffset: null };
const someReviews: ReviewsPage = { reviews: [], total: 9, nextOffset: null };

function renderStorefront({
  shop: shopOverrides = {},
  listings = many(5),
  reviews = someReviews,
  viewer = null,
  ownerProfile = owner,
}: {
  shop?: Partial<Shop>;
  listings?: ListingWithPhotos[];
  reviews?: ReviewsPage;
  viewer?: string | null;
  ownerProfile?: ShopOwnerProfile | null;
} = {}) {
  return render(
    <Storefront
      shop={{ ...shop, ...shopOverrides } as Shop}
      owner={ownerProfile}
      allListings={listings}
      listings={listings}
      query={{ sort: 'newest', categories: [] }}
      stocked={[...new Set(listings.map((l) => l.category))]}
      firstReviews={reviews}
      currentUserId={viewer}
    />,
  );
}

const navLinks = () =>
  within(screen.getByRole('navigation', { name: /sections of this page/ }))
    .getAllByRole('link')
    .map((link) => link.textContent);

const heading = (name: string | RegExp) => screen.queryByRole('heading', { name });

/** The figure printed over a facts-bar label, or undefined when the fact is absent. */
const fact = (label: string) =>
  screen.queryByText(label, { selector: 'dt' })?.closest('div')?.querySelector('dd')?.textContent;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Storefront', () => {
  it('names the page with the shop, once, and carries its tagline and verified mark', () => {
    renderStorefront();
    const h1 = screen.getAllByRole('heading', { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent('Osprey Tackle');
    expect(screen.getByText('We build what we fish.')).toBeInTheDocument();
    expect(screen.getByText('Verified Shop')).toBeInTheDocument();
    expect(screen.getByText(/Ships from Livingston, MT/)).toBeInTheDocument();
  });

  it('leaves out the verified mark, the tagline and the place a shop does not have', () => {
    renderStorefront({ shop: { is_verified: false, tagline: null }, listings: [] });
    expect(screen.queryByText('Verified Shop')).not.toBeInTheDocument();
    expect(screen.queryByText('We build what we fish.')).not.toBeInTheDocument();
    expect(screen.queryByText(/Ships from/)).not.toBeInTheDocument();
  });

  describe('reviews', () => {
    it('has a Reviews section and a nav link to it when the shop has reviews', () => {
      renderStorefront({ reviews: someReviews });
      expect(screen.getByRole('region', { name: 'Reviews' })).toBeInTheDocument();
      expect(navLinks()).toEqual(['Shop', 'About', 'Reviews', 'Buying']);
      expect(screen.getByRole('link', { name: /4\.7/ })).toHaveAttribute('href', '#reviews');
    });

    it('has neither when nobody has reviewed the shop', () => {
      renderStorefront({ reviews: noReviews, shop: { review_count: 0, average_rating: null } });
      expect(screen.queryByRole('region', { name: 'Reviews' })).not.toBeInTheDocument();
      expect(navLinks()).toEqual(['Shop', 'About', 'Buying']);
      expect(fact('0 Reviews')).toBeUndefined();
    });
  });

  describe('collections', () => {
    it('are absent for a shop that stocks one category', () => {
      renderStorefront({ listings: many(8, { category: 'reels' }) });
      expect(heading('Shop the Collections')).not.toBeInTheDocument();
      expect(heading('Listings')).toBeInTheDocument();
    });

    it('show each category with its count, linking to the filtered inventory', () => {
      renderStorefront({
        listings: [...many(3, { category: 'flies' }), ...many(2, { category: 'reels' })],
      });
      expect(heading('Shop the Collections')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Flies 3 items' })).toHaveAttribute(
        'href',
        '/shop/osprey-tackle?category=flies#shop-listings',
      );
      expect(screen.getByRole('link', { name: 'Reels 2 items' })).toBeInTheDocument();
      // With something above it, the grid is headed "All Listings".
      expect(heading('All Listings')).toBeInTheDocument();
    });
  });

  describe('the popular row', () => {
    it('shows the three most-watched listings as large cards', () => {
      renderStorefront({
        listings: [
          listing({ title: 'Quiet reel' }),
          listing({ title: 'Third', watcher_count: 5 }),
          listing({ title: 'First', watcher_count: 40 }),
          listing({ title: 'Second', watcher_count: 12 }),
          ...many(3),
        ],
      });
      const row = screen.getByRole('region', { name: 'Popular in This Shop' });
      expect(
        within(row)
          .getAllByTestId('card')
          .map((card) => card.textContent),
      ).toEqual(['First', 'Second', 'Third']);
      expect(within(row).getAllByTestId('card')[0]).toHaveAttribute('data-layout', 'shopRow');
    });

    it('is absent when nothing in the shop is being watched', () => {
      renderStorefront({ listings: many(8) });
      expect(heading('Popular in This Shop')).not.toBeInTheDocument();
    });
  });

  describe('facts', () => {
    it('prints rating, items, sales, followers and the year joined', () => {
      renderStorefront();
      expect(fact('9 Reviews')).toBe('4.7 out of 5');
      expect(fact('Items')).toBe('5');
      expect(fact('Sales')).toBe('220');
      expect(fact('Followers')).toBe('640');
      expect(fact('Joined')).toBe('2025');
    });

    it('omits a fact with nothing to say instead of printing a zero', () => {
      renderStorefront({
        shop: { review_count: 0, average_rating: null, total_transactions: 0, follower_count: 0 },
        listings: [],
        reviews: noReviews,
      });
      expect(fact('Sales')).toBeUndefined();
      expect(fact('Followers')).toBeUndefined();
      expect(fact('Items')).toBeUndefined();
      expect(screen.queryByText(/out of 5/)).not.toBeInTheDocument();
      expect(fact('Joined')).toBe('2025');
    });
  });

  describe('About', () => {
    it('sets the description, the tags and who runs the shop, linking to their profile', () => {
      renderStorefront();
      const about = screen.getByRole('region', { name: 'About Osprey Tackle' });
      expect(
        within(about).getByText('Small-batch tackle out of a garage in Livingston, Montana.'),
      ).toBeInTheDocument();
      expect(within(about).getByText('Small batch')).toBeInTheDocument();
      expect(within(about).getByText('Mara Vance')).toBeInTheDocument();
      expect(within(about).getByText('Based in Montana')).toBeInTheDocument();
      expect(within(about).getByText('24 years fishing')).toBeInTheDocument();
      expect(within(about).getByRole('link', { name: 'See Mara’s Profile' })).toHaveAttribute(
        'href',
        '/member/mara-vance',
      );
    });

    it('says what the shop sells, from its listings, when the owner has written nothing', () => {
      renderStorefront({ shop: { description: null }, listings: many(3, { category: 'rods' }) });
      expect(
        screen.getByText('Osprey Tackle has 3 items for sale, all in rods.'),
      ).toBeInTheDocument();
    });

    it('has no "Who Runs It" card when the owner’s profile is gone', () => {
      renderStorefront({ ownerProfile: null });
      expect(heading('Who Runs It')).not.toBeInTheDocument();
    });
  });

  describe('Buying from this shop', () => {
    it('gives Nessi’s rules and what this shop’s listings offer', () => {
      renderStorefront({
        listings: [
          ...many(2, { shipping_paid_by: 'seller' }),
          listing({ local_pickup: true }),
          listing(),
        ],
      });
      const buying = screen.getByRole('region', { name: 'Buying from Osprey Tackle' });
      expect(within(buying).getByText('Your Payment Is Held')).toBeInTheDocument();
      expect(within(buying).getByText('Free shipping on 2 of 4 items.')).toBeInTheDocument();
      expect(
        within(buying).getByText('Offers local pickup in Livingston, MT on 1 of 4 items.'),
      ).toBeInTheDocument();
      expect(within(buying).getByRole('link', { name: 'How Buying Works' })).toHaveAttribute(
        'href',
        '/buying',
      );
    });

    it('keeps Nessi’s rules and drops the shop’s block when it has no listings', () => {
      renderStorefront({ listings: [] });
      const buying = screen.getByRole('region', { name: 'Buying from Osprey Tackle' });
      expect(within(buying).getByText('Three Days to Check It')).toBeInTheDocument();
      expect(within(buying).queryByText('From This Shop’s Listings')).not.toBeInTheDocument();
    });
  });

  describe('the owner’s view', () => {
    const unfinished = { hero_banner_url: null, description: null };

    it('shows the owner what their storefront is missing, with the way to fix it', () => {
      renderStorefront({ viewer: OWNER_ID, shop: unfinished, listings: many(1) });
      const checklist = screen.getByRole('region', { name: 'Your Storefront' });
      expect(within(checklist).getByText(/1 of 4 done/)).toBeInTheDocument();

      fireEvent.click(within(checklist).getByRole('button', { name: 'Add a Banner' }));
      expect(nav.switchToShop).toHaveBeenCalledWith('shop-1', 'Osprey Tackle');
      expect(nav.push).toHaveBeenCalledWith('/dashboard/shop/settings');

      fireEvent.click(within(checklist).getByRole('button', { name: 'List an Item' }));
      expect(nav.push).toHaveBeenLastCalledWith('/dashboard/listings/new');
    });

    it('gives a button only to what is left, and names what is done once', () => {
      renderStorefront({ viewer: OWNER_ID, shop: unfinished, listings: many(1) });
      const checklist = screen.getByRole('region', { name: 'Your Storefront' });

      expect(
        within(checklist)
          .getAllByRole('button')
          .map((button) => button.textContent),
      ).toEqual(['Add a Banner', 'Write a Description', 'List an Item']);
      // The one finished step is a tick in the closing line, with no button and no hint.
      const done = within(checklist).getByText('Shop Photo').closest('li');
      expect(done?.textContent).toBe('Done: Shop Photo');
    });

    it('gives the owner Edit shop and Share, and no Follow, Message or closing call', () => {
      renderStorefront({ viewer: OWNER_ID });
      expect(screen.getByRole('button', { name: 'Edit Shop' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Share Osprey Tackle' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Follow/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Message/ })).not.toBeInTheDocument();
      expect(heading(/for New Arrivals/)).not.toBeInTheDocument();
    });

    it('drops the checklist once nothing is missing', () => {
      renderStorefront({ viewer: OWNER_ID, listings: many(4) });
      expect(screen.queryByRole('region', { name: 'Your Storefront' })).not.toBeInTheDocument();
    });

    it.each([
      ['a signed-in visitor', 'someone-else'],
      ['a guest', null],
    ])('never shows the checklist to %s, whatever the shop is missing', (_who, viewer) => {
      renderStorefront({ viewer, shop: unfinished, listings: many(1) });
      expect(screen.queryByRole('region', { name: 'Your Storefront' })).not.toBeInTheDocument();
      expect(screen.queryByText(/Only you can see this/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Edit Shop' })).not.toBeInTheDocument();
      // A visitor gets the shop's actions, at the top and again in the closing call.
      expect(screen.getAllByRole('button', { name: 'Follow Osprey Tackle' })).toHaveLength(2);
      expect(heading('Follow Osprey Tackle for New Arrivals')).toBeInTheDocument();
    });
  });

  describe('the one preloaded image', () => {
    const preloaded = () =>
      screen.getAllByTestId('card').filter((card) => card.dataset.preload === 'true');

    it('is the banner when the shop has one: no card preloads', () => {
      const { container } = renderStorefront();
      expect(container.querySelectorAll('img[fetchpriority="high"]')).toHaveLength(1);
      expect(screen.getByRole('img', { name: 'Osprey Tackle banner' })).toHaveAttribute(
        'fetchpriority',
        'high',
      );
      expect(preloaded()).toHaveLength(0);
    });

    it('is the lead of the listing-photo mosaic when there is no banner', () => {
      const { container } = renderStorefront({
        shop: { hero_banner_url: null },
        listings: many(3),
      });
      expect(container.querySelector('[data-hero="mosaic"]')).not.toBeNull();
      expect(container.querySelectorAll('img[fetchpriority="high"]')).toHaveLength(1);
      expect(preloaded()).toHaveLength(0);
    });

    it('is the first card when there is no banner and too few photographs for a mosaic', () => {
      const { container } = renderStorefront({
        shop: { hero_banner_url: null },
        listings: many(2),
      });
      expect(container.querySelector('[data-hero="initials"]')).toHaveTextContent('OT');
      expect(container.querySelectorAll('img[fetchpriority="high"]')).toHaveLength(0);
      expect(preloaded().map((card) => card.textContent)).toEqual([
        screen.getAllByTestId('card')[0].textContent,
      ]);
    });
  });

  it('shows an empty shop as empty, and still stands up as a page', () => {
    renderStorefront({ listings: [], reviews: noReviews });
    expect(screen.getByText(/Nothing listed right now\. Follow Osprey Tackle/)).toBeInTheDocument();
    expect(screen.queryAllByTestId('card')).toHaveLength(0);
    expect(heading('About Osprey Tackle')).toBeInTheDocument();
  });
});
