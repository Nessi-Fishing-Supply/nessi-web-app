/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import PhotoGallery from '../index';
import type { ListingPhoto } from '@/features/listings/types/listing-photo';

// Swiper ships browser-only ESM and its own CSS; the carousel branch is exercised through a
// stub so the assertions stay about the gallery's own markup.
vi.mock('swiper/react', () => ({
  Swiper: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SwiperSlide: ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => (
    <div {...props}>{children}</div>
  ),
}));
vi.mock('swiper/modules', () => ({ Navigation: {}, Pagination: {} }));
vi.mock('swiper/css', () => ({}));
vi.mock('swiper/css/navigation', () => ({}));
vi.mock('swiper/css/pagination', () => ({}));

function photo(id: string): ListingPhoto {
  return { id, image_url: `https://example.test/${id}.webp` } as ListingPhoto;
}

const onPhotoTap = vi.fn();

beforeEach(() => {
  cleanup();
  onPhotoTap.mockReset();
});

describe('PhotoGallery', () => {
  // The regression this file exists for: the gallery used to render its own decorative heart
  // (components/controls/favorite) on top of the real WatchButton the listing page already
  // renders, so a buyer saw two watch controls and tapping one of them did nothing at all.
  it('renders no watch control of its own in any branch', () => {
    const branches: ListingPhoto[][] = [[], [photo('a')], [photo('a'), photo('b')]];

    branches.forEach((photos) => {
      render(<PhotoGallery photos={photos} title="Shimano reel" onPhotoTap={onPhotoTap} />);

      expect(screen.queryByRole('button', { name: /watchlist/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /favorite/i })).not.toBeInTheDocument();
      cleanup();
    });
  });

  it('shows an empty state when the listing has no photos', () => {
    render(<PhotoGallery photos={[]} title="Shimano reel" onPhotoTap={onPhotoTap} />);

    expect(screen.getByText('No photos')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('renders a single photo as a keyboard-operable full-screen trigger', () => {
    render(<PhotoGallery photos={[photo('a')]} title="Shimano reel" onPhotoTap={onPhotoTap} />);

    const trigger = screen.getByRole('button', { name: 'View Shimano reel photo full screen' });
    expect(trigger).toHaveAttribute('tabindex', '0');
    expect(screen.getByAltText('Shimano reel photo')).toBeInTheDocument();
  });

  it('labels every slide and counts the photos when there are several', () => {
    render(
      <PhotoGallery
        photos={[photo('a'), photo('b'), photo('c')]}
        title="Shimano reel"
        onPhotoTap={onPhotoTap}
      />,
    );

    expect(screen.getByLabelText('Photo 1 of 3')).toBeInTheDocument();
    expect(screen.getByLabelText('Photo 3 of 3')).toBeInTheDocument();
    expect(screen.getByText('1/3')).toBeInTheDocument();
  });
});
