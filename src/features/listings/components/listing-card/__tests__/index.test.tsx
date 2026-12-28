/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';

import ListingCard, { CARD_PHOTO_SIZES, MAX_CARD_PHOTOS } from '../index';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (...args: unknown[]) => push(...args) }),
}));

// The watch button reaches for a session, a toast provider and two query hooks. None of that is
// what this file is testing.
vi.mock('@/features/watchlist/components/watch-button', () => ({
  default: () => <button type="button">Add to watchlist</button>,
}));

function makeListing(overrides: Partial<ListingWithPhotos> = {}): ListingWithPhotos {
  return {
    id: 'listing-1',
    title: 'Shimano Curado DC',
    price_cents: 25000,
    condition: 'very_good',
    location_city: 'Cookeville',
    location_state: 'Tennessee',
    listing_photos: [],
    ...overrides,
  } as unknown as ListingWithPhotos;
}

/** `count` photos, named a, b, c … so a test can tell which ones a card kept. */
function photoSet(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    image_url: `https://example.test/${String.fromCharCode(97 + index)}.webp`,
  })) as ListingWithPhotos['listing_photos'];
}

/**
 * happy-dom lays nothing out, so a strip has no width and never scrolls. Give it a width, record
 * where it is asked to scroll to, and let a test say where it has got to: `showPhoto(1)` is
 * resting on the second photo, `showPhoto(0.4)` is 40% of the way there.
 */
function stubStrip(strip: HTMLElement, width = 200) {
  const scrolls: ScrollToOptions[] = [];
  let scrollLeft = 0;
  Object.defineProperty(strip, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(strip, 'scrollLeft', { get: () => scrollLeft, configurable: true });
  const showPhoto = (index: number) => {
    scrollLeft = index * width;
    fireEvent.scroll(strip);
  };
  let follows = false;
  strip.scrollTo = ((options: ScrollToOptions) => {
    scrolls.push(options);
    if (follows) showPhoto((options.left ?? 0) / width);
  }) as typeof strip.scrollTo;
  return {
    scrolls,
    showPhoto,
    /** From here on the strip arrives wherever it is sent, as a real one does. */
    follow() {
      follows = true;
    },
    /** Which photo the strip is resting on. */
    photo: () => scrollLeft / width,
  };
}

const arrow = (container: HTMLElement, which: 'prev' | 'next') =>
  container.querySelector<HTMLButtonElement>(`[data-arrow="${which}"]`);

beforeEach(() => {
  cleanup();
  push.mockReset();
  vi.unstubAllGlobals();
});

describe('ListingCard', () => {
  it('renders the title, the price and a link to the listing', () => {
    render(<ListingCard listing={makeListing()} />);

    expect(screen.getByText('Shimano Curado DC')).toBeInTheDocument();
    expect(screen.getByText('$250')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/listing/listing-1');
  });

  // The owner decision of 2026-09-05: the design system's card has room for one 11px line, and it
  // belongs to the seller. The location line these assertions replace shipped until this change.
  it('renders the seller in the card, not the location', () => {
    render(
      <ListingCard
        listing={makeListing({
          seller: { kind: 'member', name: 'Dale Hollow', slug: 'dale', avatar_url: null },
        })}
      />,
    );

    expect(screen.getByText('Dale Hollow')).toBeInTheDocument();
    expect(screen.queryByText(/Cookeville/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Tennessee/)).not.toBeInTheDocument();
  });

  it('marks a shop seller with the SHOP badge', () => {
    render(
      <ListingCard
        listing={makeListing({
          seller: {
            kind: 'shop',
            name: 'Osprey Tackle',
            slug: 'osprey-tackle',
            avatar_url: null,
            is_verified: true,
          },
        })}
      />,
    );

    expect(screen.getByText('Osprey Tackle')).toBeInTheDocument();
    expect(screen.getByText('Shop')).toBeInTheDocument();
  });

  it('renders no seller line at all when the listing carries no seller', () => {
    render(<ListingCard listing={makeListing()} />);

    expect(screen.queryByText(/sold by/i)).not.toBeInTheDocument();
    expect(screen.getByText('Shimano Curado DC')).toBeInTheDocument();
  });

  // Replaces an assertion that every photo carried its own alt text. The slides are now
  // aria-hidden decorative links, so alt would never be announced: the card's accessible content
  // is the title, the price and the seller, and a grid of 32 cards must not read
  // "<title> image 1, <title> image 2" for each one. The gallery on the listing page is where
  // photos are content.
  it('renders every photo as a snap slide, hidden from assistive tech', () => {
    const { container } = render(
      <ListingCard
        listing={makeListing({
          listing_photos: [
            { id: 'p1', image_url: 'https://example.test/a.webp' },
            { id: 'p2', image_url: 'https://example.test/b.webp' },
          ] as ListingWithPhotos['listing_photos'],
        })}
      />,
    );

    expect(container.querySelectorAll('[data-slide]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-photos]')).toHaveLength(1);
    container.querySelectorAll('[data-slide]').forEach((slide) => {
      expect(slide).toHaveAttribute('aria-hidden', 'true');
      expect(slide).toHaveAttribute('tabindex', '-1');
    });
    // Exactly one link is exposed for the listing, however many photos there are.
    expect(screen.getAllByRole('link', { name: 'Shimano Curado DC' })).toHaveLength(1);
  });

  it('a multi-photo strip is one named, keyboard-reachable group that arrow keys scroll', () => {
    const { container } = render(
      <ListingCard
        listing={makeListing({
          listing_photos: [
            { id: 'p1', image_url: 'https://example.test/a.webp' },
            { id: 'p2', image_url: 'https://example.test/b.webp' },
            { id: 'p3', image_url: 'https://example.test/c.webp' },
          ] as ListingWithPhotos['listing_photos'],
        })}
      />,
    );
    // A scroll container must be reachable by keyboard (axe scrollable-region-focusable), and a
    // tab stop must have a name: one stop, named for what it holds.
    const strip = screen.getByRole('group', { name: 'Shimano Curado DC: 3 photos' });
    expect(strip).toHaveAttribute('tabindex', '0');
    const { scrolls, showPhoto } = stubStrip(strip, 200);
    fireEvent.keyDown(strip, { key: 'ArrowRight' });
    showPhoto(2);
    fireEvent.keyDown(strip, { key: 'ArrowLeft' });
    expect(scrolls).toEqual([
      expect.objectContaining({ left: 200 }),
      expect.objectContaining({ left: 200 }),
    ]);
    // The listing link's name is unchanged, and it is still the only link exposed.
    expect(screen.getAllByRole('link', { name: 'Shimano Curado DC' })).toHaveLength(1);
    expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  // Audit 2026-12-03 P-6: a horizontal scroller near the viewport loads every slide, so a results
  // page fetched photos nobody could see. Only the first photo's image exists until the strip is
  // reached for; every slide's frame is still there, so the strip scrolls and its name counts all.
  describe('photos past the first load only on intent', () => {
    const threePhotos = () =>
      makeListing({
        listing_photos: [
          { id: 'p1', image_url: 'https://example.test/a.webp' },
          { id: 'p2', image_url: 'https://example.test/b.webp' },
          { id: 'p3', image_url: 'https://example.test/c.webp' },
        ] as ListingWithPhotos['listing_photos'],
      });

    it.each([
      ['hover', (strip: HTMLElement) => fireEvent.pointerEnter(strip)],
      ['touch', (strip: HTMLElement) => fireEvent.touchStart(strip)],
      ['focus', (strip: HTMLElement) => fireEvent.focus(strip)],
      ['scroll', (strip: HTMLElement) => fireEvent.scroll(strip)],
      ['arrow key', (strip: HTMLElement) => fireEvent.keyDown(strip, { key: 'ArrowRight' })],
    ])('renders one image until %s, then all of them', (_, interact) => {
      const { container } = render(<ListingCard listing={threePhotos()} />);
      const strip = screen.getByRole('group', { name: 'Shimano Curado DC: 3 photos' });

      expect(container.querySelectorAll('[data-slide]')).toHaveLength(3);
      expect(container.querySelectorAll('img')).toHaveLength(1);
      expect(container.querySelector('img')).toHaveAttribute('src', 'https://example.test/a.webp');

      interact(strip);

      expect(container.querySelectorAll('img')).toHaveLength(3);
    });

    it('keeps one named tab stop before the other photos have loaded', () => {
      const { container } = render(<ListingCard listing={threePhotos()} />);
      expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
      expect(screen.getByRole('group', { name: 'Shimano Curado DC: 3 photos' })).toBeVisible();
    });
  });

  // Owner decision (test/home-wide-1800): a card carries up to three photos, however many the
  // listing has. The listing page's gallery is where the rest are.
  describe('at most three photos', () => {
    it('renders only the first three, and names the strip for what it holds', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(7) })} />,
      );

      expect(MAX_CARD_PHOTOS).toBe(3);
      expect(container.querySelectorAll('[data-slide]')).toHaveLength(3);
      const strip = screen.getByRole('group', { name: 'Shimano Curado DC: 3 photos' });
      expect(container.querySelectorAll('img')).toHaveLength(1);

      fireEvent.pointerEnter(strip);

      const sources = [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'));
      expect(sources).toEqual([
        'https://example.test/a.webp',
        'https://example.test/b.webp',
        'https://example.test/c.webp',
      ]);
    });

    it('counts photos that have an image, so a row without one never takes a slot', () => {
      const photos = [
        { id: 'empty', image_url: null },
        ...(photoSet(4) ?? []),
      ] as ListingWithPhotos['listing_photos'];
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photos })} />,
      );

      expect(container.querySelectorAll('[data-slide]')).toHaveLength(3);
      // The first photo with an image is the one that loads up front.
      expect(container.querySelector('img')).toHaveAttribute('src', 'https://example.test/a.webp');
    });

    it('still says "2 photos" for a listing with two', () => {
      render(<ListingCard listing={makeListing({ listing_photos: photoSet(2) })} />);
      expect(screen.getByRole('group', { name: 'Shimano Curado DC: 2 photos' })).toBeVisible();
    });
  });

  // Owner decision (test/home-wide-1800): hover shows a previous and a next arrow over the photo
  // instead of zooming it. They are pointer conveniences over the same scroll-snap strip.
  describe('photo arrows', () => {
    it('shows neither arrow on a card with one photo, or none', () => {
      const one = render(<ListingCard listing={makeListing({ listing_photos: photoSet(1) })} />);
      expect(one.container.querySelectorAll('[data-arrow]')).toHaveLength(0);
      one.unmount();

      const none = render(<ListingCard listing={makeListing()} />);
      expect(none.container.querySelectorAll('[data-arrow]')).toHaveLength(0);
    });

    // Owner decision (test/home-wide-1800): both arrows, always, and the photos go round.
    it.each([2, 3])('shows both arrows on a card with %i photos, on every photo', (count) => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(count) })} />,
      );
      const strip = stubStrip(screen.getByRole('group'));

      for (let photo = 0; photo < count; photo += 1) {
        strip.showPhoto(photo);
        expect(arrow(container, 'prev')).not.toBeNull();
        expect(arrow(container, 'next')).not.toBeNull();
      }
    });

    it('next on the last photo lands on the first, in one jump', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />,
      );
      const strip = stubStrip(screen.getByRole('group'));
      strip.showPhoto(2);

      fireEvent.click(arrow(container, 'next')!);

      // A cut, not a glide back across the photos in between.
      expect(strip.scrolls).toEqual([{ left: 0, behavior: 'auto' }]);
    });

    it('previous on the first photo lands on the last, in one jump', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />,
      );
      const strip = stubStrip(screen.getByRole('group'));

      fireEvent.click(arrow(container, 'prev')!);

      expect(strip.scrolls).toEqual([{ left: 400, behavior: 'auto' }]);
    });

    it('wraps at the last of the three kept photos, whatever the listing holds', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(9) })} />,
      );
      const strip = stubStrip(screen.getByRole('group'));

      fireEvent.click(arrow(container, 'prev')!);
      strip.showPhoto(2);
      fireEvent.click(arrow(container, 'next')!);

      expect(strip.scrolls.map((scroll) => scroll.left)).toEqual([400, 0]);
    });

    it.each([
      ['next', [1, 2, 0, 1, 2, 0, 1]],
      ['prev', [2, 1, 0, 2, 1, 0, 2]],
    ] as const)('goes round and round on %s without a dead end', (which, visits) => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />,
      );
      const strip = stubStrip(screen.getByRole('group'));
      strip.follow();

      const seen = visits.map(() => {
        fireEvent.click(arrow(container, which)!);
        return strip.photo();
      });

      expect(seen).toEqual(visits);
      // Only the wraps jump; the steps between neighbors still glide.
      expect(strip.scrolls.map((scroll) => scroll.behavior)).toEqual(
        which === 'next'
          ? ['smooth', 'smooth', 'auto', 'smooth', 'smooth', 'auto', 'smooth']
          : ['auto', 'smooth', 'smooth', 'auto', 'smooth', 'smooth', 'auto'],
      );
    });

    it('goes back and forth between the two photos of a two-photo card', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(2) })} />,
      );
      const strip = stubStrip(screen.getByRole('group'));
      strip.follow();

      const seen = ['next', 'next', 'next', 'prev', 'prev'].map((which) => {
        fireEvent.click(arrow(container, which as 'next' | 'prev')!);
        return strip.photo();
      });

      expect(seen).toEqual([1, 0, 1, 0, 1]);
    });

    it('wraps the same way from the keyboard as from the arrows', () => {
      render(<ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />);
      const group = screen.getByRole('group');
      const strip = stubStrip(group);
      strip.follow();

      fireEvent.keyDown(group, { key: 'ArrowLeft' });
      expect(strip.photo()).toBe(2);
      fireEvent.keyDown(group, { key: 'ArrowRight' });
      expect(strip.photo()).toBe(0);

      expect(strip.scrolls).toEqual([
        { left: 400, behavior: 'auto' },
        { left: 0, behavior: 'auto' },
      ]);
    });

    it('a second quick press that runs past the end wraps instead of stopping there', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />,
      );
      const strip = stubStrip(screen.getByRole('group'));
      strip.showPhoto(1);

      fireEvent.click(arrow(container, 'next')!);
      // 40% of the way to the last photo when the second press lands.
      strip.showPhoto(1.4);
      fireEvent.click(arrow(container, 'next')!);

      expect(strip.scrolls.map((scroll) => scroll.left)).toEqual([400, 0]);
    });

    it('loads the other photos when the first press is a wrap', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />,
      );
      stubStrip(screen.getByRole('group'));
      expect(container.querySelectorAll('img')).toHaveLength(1);

      fireEvent.click(arrow(container, 'prev')!);

      expect(container.querySelectorAll('img')).toHaveLength(3);
    });

    it('scrolls the strip one photo per press, the same scroll the arrow keys make', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />,
      );
      const group = screen.getByRole('group');
      const strip = stubStrip(group, 240);

      fireEvent.click(arrow(container, 'next')!);
      strip.showPhoto(1);
      fireEvent.keyDown(group, { key: 'ArrowRight' });
      strip.showPhoto(2);
      fireEvent.click(arrow(container, 'prev')!);
      strip.showPhoto(1);
      fireEvent.keyDown(group, { key: 'ArrowLeft' });

      expect(strip.scrolls).toEqual([
        { left: 240, behavior: 'smooth' },
        { left: 480, behavior: 'smooth' },
        { left: 240, behavior: 'smooth' },
        { left: 0, behavior: 'smooth' },
      ]);
    });

    it('moves two photos for two quick presses, the second landing mid-glide', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />,
      );
      const strip = stubStrip(screen.getByRole('group'));

      fireEvent.click(arrow(container, 'next')!);
      // 40% of the way to photo 2: one width from here would stop short and snap back to it.
      strip.showPhoto(0.4);
      fireEvent.click(arrow(container, 'next')!);

      expect(strip.scrolls.map((scroll) => scroll.left)).toEqual([200, 400]);
    });

    it('scrolls instantly for someone who asked for reduced motion', () => {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />,
      );
      const group = screen.getByRole('group');
      const strip = stubStrip(group);

      fireEvent.click(arrow(container, 'next')!);
      fireEvent.keyDown(group, { key: 'ArrowRight' });

      expect(strip.scrolls).toEqual([
        { left: 200, behavior: 'auto' },
        { left: 200, behavior: 'auto' },
      ]);
    });

    it('loads the other photos when an arrow is pressed (the reveal the strip already has)', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />,
      );
      stubStrip(screen.getByRole('group'));
      expect(container.querySelectorAll('img')).toHaveLength(1);

      fireEvent.click(arrow(container, 'next')!);

      expect(container.querySelectorAll('img')).toHaveLength(3);
    });

    it('never navigates: an arrow is a button beside the scroller, outside every link', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />,
      );
      const group = screen.getByRole('group');
      stubStrip(group);
      const next = arrow(container, 'next')!;

      expect(next.tagName).toBe('BUTTON');
      expect(next).toHaveAttribute('type', 'button');
      expect(next.closest('a')).toBeNull();
      // A sibling of the scroller, not a child of it or of a slide's link.
      expect(next.parentElement).toBe(group.parentElement);
      expect(group.contains(next)).toBe(false);

      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      next.dispatchEvent(click);

      expect(push).not.toHaveBeenCalled();
      // Still exactly one exposed link, and it still goes to the listing.
      expect(screen.getByRole('link', { name: 'Shimano Curado DC' })).toHaveAttribute(
        'href',
        '/listing/listing-1',
      );
    });

    it('keeps the arrows out of the keyboard and screen-reader path', () => {
      const { container } = render(
        <ListingCard listing={makeListing({ listing_photos: photoSet(3) })} />,
      );
      const group = screen.getByRole('group');
      stubStrip(group).showPhoto(1);

      container.querySelectorAll('[data-arrow]').forEach((button) => {
        expect(button).toHaveAttribute('aria-hidden', 'true');
        expect(button).toHaveAttribute('tabindex', '-1');
      });
      expect(screen.queryAllByRole('button', { name: /photo/i })).toHaveLength(0);
      // The strip is still the card's one tab stop.
      expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(1);

      // A press does not pull focus off wherever the keyboard left it.
      group.focus();
      const pressed = fireEvent.mouseDown(arrow(container, 'next')!);
      expect(pressed).toBe(false);
      expect(group).toHaveFocus();
    });
  });

  // test/home-wide-1800: the layout decides the photo's `sizes`, and is written to the root so
  // the stylesheet can size the Home layouts for the wide column.
  describe('layout', () => {
    it.each(['grid', 'results', 'strip', 'homeGrid', 'homeRow', 'homeRow4', 'shopRow'] as const)(
      'passes the %s sizes to the photo and names the layout on the card',
      (layout) => {
        const { container } = render(
          <ListingCard listing={makeListing({ listing_photos: photoSet(1) })} layout={layout} />,
        );

        expect(container.querySelector('img')).toHaveAttribute('sizes', CARD_PHOTO_SIZES[layout]);
        expect(container.querySelector('article')).toHaveAttribute('data-layout', layout);
      },
    );

    it('is the grid layout unless told otherwise', () => {
      const { container } = render(<ListingCard listing={makeListing()} />);
      expect(container.querySelector('article')).toHaveAttribute('data-layout', 'grid');
    });

    it('a Home row of four differs from a row of five only from the width where a fifth card fits', () => {
      const terms = (sizes: string) => sizes.split(', ');
      expect(terms(CARD_PHOTO_SIZES.homeRow4).slice(0, 2)).toEqual(
        terms(CARD_PHOTO_SIZES.homeRow).slice(0, 2),
      );
      // Four across is the same photo whether it is a row or the "Just listed" grid.
      expect(terms(CARD_PHOTO_SIZES.homeRow4).slice(2)).toEqual(
        terms(CARD_PHOTO_SIZES.homeGrid).slice(2),
      );
    });
  });

  // The badge's description used to be cut off by the photo well, which clips. It now renders on
  // the body, outside the card and everything that clips the card.
  describe('condition description', () => {
    it('opens outside the card, so the photo well cannot clip it', () => {
      const { container } = render(
        <ListingCard
          listing={makeListing({ condition: 'like_new', listing_photos: photoSet(2) })}
        />,
      );
      const card = container.querySelector('article')!;

      fireEvent.click(screen.getByRole('button', { name: 'Like New, what this means' }));

      const description = screen.getByRole('tooltip');
      expect(card.contains(description)).toBe(false);
      expect(description.parentElement).toBe(document.body);
      // Opening it is not a navigation.
      expect(push).not.toHaveBeenCalled();
    });
  });

  it('preloads only its first photo, and only when asked to', () => {
    const listing = makeListing({
      listing_photos: [
        { id: 'p1', image_url: 'https://example.test/a.webp' },
        { id: 'p2', image_url: 'https://example.test/b.webp' },
      ] as ListingWithPhotos['listing_photos'],
    });
    const { container, rerender } = render(<ListingCard listing={listing} />);
    expect(container.querySelectorAll('img[fetchpriority="high"]')).toHaveLength(0);

    rerender(<ListingCard listing={listing} preload />);
    fireEvent.pointerEnter(screen.getByRole('group'));
    const images = container.querySelectorAll('img');
    expect(images).toHaveLength(2);
    expect(images[0]).toHaveAttribute('fetchpriority', 'high');
    expect(images[1]).not.toHaveAttribute('fetchpriority');
    expect(images[1]).toHaveAttribute('loading', 'lazy');
  });

  it('uses the stored 512px thumbnail for the card photo', () => {
    const { container } = render(
      <ListingCard
        listing={makeListing({
          listing_photos: [
            {
              id: 'p1',
              image_url: 'https://example.test/a.webp',
              thumbnail_url: 'https://example.test/thumbs/a.webp',
            },
          ] as ListingWithPhotos['listing_photos'],
        })}
      />,
    );
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      'https://example.test/thumbs/a.webp',
    );
  });

  it('says nothing about photos when there is only one', () => {
    render(
      <ListingCard
        listing={makeListing({
          listing_photos: [
            { id: 'p1', image_url: 'https://example.test/a.webp' },
          ] as ListingWithPhotos['listing_photos'],
        })}
      />,
    );
    expect(screen.queryByText(/photos$/)).not.toBeInTheDocument();
    // Nothing to scroll, so nothing to reach.
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('is an article, not an anchor, so the seller link is valid HTML', () => {
    const { container } = render(<ListingCard listing={makeListing()} />);

    expect(container.querySelector('article')).not.toBeNull();
    expect(container.querySelector('a > a')).toBeNull();
  });

  it('leaves the title link unhijacked, so a modified click can open a new tab', () => {
    render(<ListingCard listing={makeListing()} />);

    const link = screen.getByRole('link', { name: 'Shimano Curado DC' });
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true });
    link.dispatchEvent(event);

    // preventDefault would strip a Cmd-click of its "open in a new tab" meaning.
    expect(event.defaultPrevented).toBe(false);
    expect(push).not.toHaveBeenCalled();
  });

  it('links a member seller to their profile', () => {
    render(
      <ListingCard
        listing={makeListing({
          seller: { kind: 'member', name: 'Dale Hollow', slug: 'dale', avatar_url: null },
        })}
      />,
    );

    expect(screen.getByRole('link', { name: /Dale Hollow/ })).toHaveAttribute(
      'href',
      '/member/dale',
    );
  });

  it('links a shop seller to its shop page', () => {
    render(
      <ListingCard
        listing={makeListing({
          seller: {
            kind: 'shop',
            name: 'Osprey Tackle',
            slug: 'osprey-tackle',
            avatar_url: null,
            is_verified: true,
          },
        })}
      />,
    );

    expect(screen.getByRole('link', { name: /Osprey Tackle/ })).toHaveAttribute(
      'href',
      '/shop/osprey-tackle',
    );
  });

  // One vocabulary on every card. The audit saw "NWT" on grid cards and "NEW WITH TAGS" on shop
  // cards, and "PARTS" for poor: the same tier read three ways depending on the grid.
  it.each([
    ['new_with_tags', 'New with Tags'],
    ['poor', 'For Parts'],
  ] as const)('shows %s as "%s" at either density', (condition, label) => {
    const { unmount } = render(<ListingCard listing={makeListing({ condition })} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    unmount();
    render(<ListingCard listing={makeListing({ condition })} density="compact" />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('shows "Free Shipping" only when the seller pays for it', () => {
    const { unmount } = render(
      <ListingCard listing={makeListing({ shipping_paid_by: 'seller' })} />,
    );
    expect(screen.getByText('Free Shipping')).toBeInTheDocument();
    unmount();
    render(<ListingCard listing={makeListing({ shipping_paid_by: 'buyer' })} />);
    expect(screen.queryByText('Free Shipping')).not.toBeInTheDocument();
  });

  it('shows the previous price when the listing has dropped', () => {
    render(<ListingCard listing={makeListing()} previousPriceCents={30000} />);
    expect(screen.getByText('$300')).toBeInTheDocument();
  });

  // A shop's storefront, a member's profile and "More from …" already say whose gear it is.
  describe('hideSeller', () => {
    const shopListing = () =>
      makeListing({
        shipping_paid_by: 'seller',
        seller: {
          kind: 'shop',
          name: 'Osprey Tackle',
          slug: 'osprey-tackle',
          avatar_url: null,
          is_verified: true,
        },
      });

    it('leaves out the seller name, its SHOP badge and the link to the seller', () => {
      render(<ListingCard listing={shopListing()} hideSeller />);

      expect(screen.queryByText('Osprey Tackle')).not.toBeInTheDocument();
      expect(screen.queryByText('Shop')).not.toBeInTheDocument();
      const links = screen.getAllByRole('link');
      expect(links).toHaveLength(1);
      expect(links[0]).toHaveAttribute('href', '/listing/listing-1');
    });

    it('keeps everything else the card says', () => {
      render(<ListingCard listing={shopListing()} hideSeller />);

      expect(screen.getByText('$250')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Shimano Curado DC' })).toBeInTheDocument();
      expect(screen.getByText('Free Shipping')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Add to watchlist' })).toBeInTheDocument();
    });

    it('shows the seller unless asked not to', () => {
      render(<ListingCard listing={shopListing()} />);
      expect(screen.getByText('Osprey Tackle')).toBeInTheDocument();
    });
  });

  // The sell wizard's Review step shows the card as a picture of the listing to be.
  describe('preview', () => {
    const draft = () => makeListing({ shipping_paid_by: 'seller', listing_photos: photoSet(3) });

    it('offers no save heart and no photo arrows', () => {
      const { container } = render(<ListingCard listing={draft()} preview />);

      expect(screen.queryByRole('button', { name: 'Add to watchlist' })).not.toBeInTheDocument();
      expect(arrow(container, 'prev')).toBeNull();
      expect(arrow(container, 'next')).toBeNull();
    });

    it('shows the cover photo alone: no strip to step through, and no tab stop', () => {
      const { container } = render(<ListingCard listing={draft()} preview />);

      expect(container.querySelectorAll('[data-slide]')).toHaveLength(1);
      expect(container.querySelectorAll('img')).toHaveLength(1);
      expect(screen.queryByRole('group')).not.toBeInTheDocument();
      expect(container.querySelector('[data-photos]')).toHaveAttribute('tabindex', '-1');
    });

    it('is inert, so nothing in it can be pressed or focused', () => {
      const { container } = render(<ListingCard listing={draft()} preview />);
      expect(container.querySelector('article')).toHaveAttribute('inert');
    });

    it('still shows what a buyer reads: price, title, condition and free shipping', () => {
      render(<ListingCard listing={draft()} preview />);

      expect(screen.getByText('$250')).toBeInTheDocument();
      expect(screen.getByText('Shimano Curado DC')).toBeInTheDocument();
      expect(screen.getByText('Free Shipping')).toBeInTheDocument();
    });

    it('a card that is not a preview is not inert and keeps its heart', () => {
      const { container } = render(<ListingCard listing={draft()} />);

      expect(container.querySelector('article')).not.toHaveAttribute('inert');
      expect(screen.getByRole('button', { name: 'Add to watchlist' })).toBeInTheDocument();
      expect(arrow(container, 'next')).not.toBeNull();
    });
  });
});
