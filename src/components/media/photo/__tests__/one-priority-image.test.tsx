/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import ResultsGrid from '@/features/listings/components/results-grid';
import ListingScrollStrip from '@/components/layout/listing-scroll-strip';
import ListingsSection from '@/features/editorial/components/home/listings-section';
import PhotoGallery from '@/features/listings/components/photo-gallery';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import type { ListingPhoto } from '@/features/listings/types/listing-photo';

// The rule (components/media/photo): one preloaded, high-priority image per route, and it is the
// LCP element. These render each list a route is built from and count the images marked
// `fetchpriority="high"` (Photo sets it exactly when it preloads). The audit that prompted this
// found four equal-priority preloads on a shop page and one in every scroll strip.

vi.mock('@/features/watchlist/components/watch-button', () => ({
  default: () => <button type="button">Watch</button>,
}));
vi.mock('@/components/controls/pagination', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('swiper/react', () => ({
  Swiper: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SwiperSlide: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('swiper/css', () => ({}));

const justListed = vi.hoisted(() => vi.fn());
vi.mock('@/features/editorial/services/editorial', () => ({ getJustListed: justListed }));

function listings(count: number): ListingWithPhotos[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `listing-${i}`,
    title: `Reel ${i}`,
    price_cents: 1000 + i,
    condition: 'good',
    listing_photos: [
      { id: `p${i}a`, image_url: `https://example.test/${i}a.webp` },
      { id: `p${i}b`, image_url: `https://example.test/${i}b.webp` },
    ],
  })) as unknown as ListingWithPhotos[];
}

const highPriority = (root: HTMLElement) => root.querySelectorAll('img[fetchpriority="high"]');

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('one priority image per route', () => {
  it('search results: exactly one, the first card', () => {
    const { container } = render(
      <ResultsGrid
        preloadFirst
        listings={listings(24)}
        isLoading={false}
        hasMore={false}
        isLoadingMore={false}
        onLoadMore={() => {}}
        empty={null}
      />,
    );
    const marked = highPriority(container);
    expect(marked).toHaveLength(1);
    expect(marked[0]).toHaveAttribute('src', 'https://example.test/0a.webp');
  });

  it("category results: none (the category hero is the page's priority image)", () => {
    const { container } = render(
      <ResultsGrid
        listings={listings(24)}
        isLoading={false}
        hasMore={false}
        isLoadingMore={false}
        onLoadMore={() => {}}
        empty={null}
      />,
    );
    expect(highPriority(container)).toHaveLength(0);
  });

  it('a scroll strip: none, wherever it sits', () => {
    const { container } = render(
      <ListingScrollStrip title="Similar" ariaLabel="Similar listings" listings={listings(8)} />,
    );
    expect(highPriority(container)).toHaveLength(0);
    // Every card shows only its first photo until someone reaches for it.
    expect(container.querySelectorAll('img')).toHaveLength(8);
  });

  it("Home's Just listed grid: none (the hero is Home's priority image)", async () => {
    justListed.mockResolvedValue(listings(12));
    const { container } = render(await ListingsSection());
    expect(highPriority(container)).toHaveLength(0);
    expect(container.querySelectorAll('img')).toHaveLength(12);
  });

  it('the listing gallery: exactly one, photo 1; photo 2 on idle; the rest on demand', () => {
    vi.useFakeTimers();
    const photos = Array.from(
      { length: 7 },
      (_, i) => ({ id: `g${i}`, image_url: `https://example.test/g${i}.webp` }) as ListingPhoto,
    );
    const { container } = render(
      <PhotoGallery photos={photos} title="Reel" onPhotoTap={() => {}} />,
    );
    const stage = () => container.querySelectorAll('img[alt^="Reel photo"]');

    expect(highPriority(container)).toHaveLength(1);
    expect(highPriority(container)[0]).toHaveAttribute('alt', 'Reel photo 1');
    // Before the browser is idle the stage holds photo 1 alone.
    expect(stage()).toHaveLength(1);

    act(() => {
      vi.runAllTimers();
    });
    expect(stage()).toHaveLength(2);
    expect(highPriority(container)).toHaveLength(1);
  });
});
