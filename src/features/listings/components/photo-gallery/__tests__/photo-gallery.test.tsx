/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import PhotoGallery from '../index';
import type { ListingPhoto } from '@/features/listings/types/listing-photo';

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

  it('shows and focuses the photo the viewer closed on', async () => {
    const photos = [photo('a'), photo('b'), photo('c')];
    const { rerender, container } = render(
      <PhotoGallery photos={photos} title="Shimano reel" onPhotoTap={onPhotoTap} />,
    );

    rerender(
      <PhotoGallery
        photos={photos}
        title="Shimano reel"
        onPhotoTap={onPhotoTap}
        showPhoto={{ index: 2 }}
      />,
    );

    await vi.waitFor(() =>
      expect(document.activeElement).toBe(container.querySelector('[data-slide="2"]')),
    );
  });

  it('tabs to the main photo before the thumbnails, and the rail is one tab stop', () => {
    const photos = [photo('a'), photo('b'), photo('c')];
    const { container } = render(
      <PhotoGallery photos={photos} title="Shimano reel" onPhotoTap={onPhotoTap} />,
    );
    const tabbable = Array.from(
      container.querySelectorAll<HTMLElement>('button:not([tabindex="-1"])'),
    );
    const thumbs = screen.getAllByRole('button', { name: /^Show photo/ });

    expect(tabbable[0]).toBe(container.querySelector('[data-slide="0"]'));
    expect(thumbs.filter((thumb) => thumb.tabIndex === 0)).toHaveLength(1);
    expect(tabbable.indexOf(thumbs[0])).toBeGreaterThan(0);
  });

  it('moves between thumbnails with the arrow keys', async () => {
    const photos = [photo('a'), photo('b'), photo('c')];
    render(<PhotoGallery photos={photos} title="Shimano reel" onPhotoTap={onPhotoTap} />);
    const thumbs = screen.getAllByRole('button', { name: /^Show photo/ });

    thumbs[0].focus();
    fireEvent.keyDown(thumbs[0], { key: 'ArrowDown' });

    expect(document.activeElement).toBe(thumbs[1]);
    await vi.waitFor(() => expect(thumbs[1]).toHaveAttribute('aria-current', 'true'));
    expect(thumbs[1].tabIndex).toBe(0);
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
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
  });

  it('opens the full-screen viewer from the keyboard on a multi-photo listing (A-S2)', () => {
    render(
      <PhotoGallery
        photos={[photo('a'), photo('b'), photo('c')]}
        title="Shimano reel"
        onPhotoTap={onPhotoTap}
      />,
    );

    const open = screen.getByRole('button', { name: 'View photo 1 of 3 full screen' });
    // A real <button>: Enter and Space activate it natively, so a click stands in for both.
    expect(open.tagName).toBe('BUTTON');
    open.focus();
    expect(open).toHaveFocus();
    fireEvent.click(open);
    expect(onPhotoTap).toHaveBeenCalledWith(0);
  });

  it('keeps the off-screen slides out of the Tab order', () => {
    render(
      <PhotoGallery
        photos={[photo('a'), photo('b'), photo('c')]}
        title="Shimano reel"
        onPhotoTap={onPhotoTap}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'View photo 1 of 3 full screen' }),
    ).not.toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('button', { name: 'View photo 2 of 3 full screen' })).toHaveAttribute(
      'tabindex',
      '-1',
    );
  });

  it('pages with the arrows, hiding the one that has nowhere to go', () => {
    render(
      <PhotoGallery
        photos={[photo('a'), photo('b')]}
        title="Shimano reel"
        onPhotoTap={onPhotoTap}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Previous photo' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));

    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next photo' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous photo' })).toBeInTheDocument();
  });

  it('moves the stage to the thumbnail that was picked, and marks it current', () => {
    render(
      <PhotoGallery
        photos={[photo('a'), photo('b'), photo('c')]}
        title="Shimano reel"
        onPhotoTap={onPhotoTap}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show photo 3 of 3' }));

    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show photo 3 of 3' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    // The open-full-screen control follows the photo on show, at its index.
    fireEvent.click(screen.getByRole('button', { name: 'View photo 3 of 3 full screen' }));
    expect(onPhotoTap).toHaveBeenCalledWith(2);
  });

  it('moves a photo at a time with the arrow keys, taking focus along', () => {
    render(
      <PhotoGallery
        photos={[photo('a'), photo('b'), photo('c')]}
        title="Shimano reel"
        onPhotoTap={onPhotoTap}
      />,
    );
    const first = screen.getByRole('button', { name: 'View photo 1 of 3 full screen' });
    first.focus();

    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View photo 2 of 3 full screen' })).toHaveFocus();

    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
  });

  it('preloads photo 1 only, and mounts later photos as they are reached', () => {
    render(
      <PhotoGallery
        photos={[photo('a'), photo('b'), photo('c'), photo('d')]}
        title="Shimano reel"
        onPhotoTap={onPhotoTap}
      />,
    );

    expect(screen.getByAltText('Shimano reel photo 1')).toHaveAttribute('fetchpriority', 'high');
    expect(screen.queryByAltText('Shimano reel photo 3')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(screen.getByAltText('Shimano reel photo 3')).toBeInTheDocument();
    expect(screen.queryByAltText('Shimano reel photo 4')).not.toBeInTheDocument();
  });

  it('scrolls on a mouse drag without opening the viewer, and still opens on a click', () => {
    render(
      <PhotoGallery
        photos={[photo('a'), photo('b')]}
        title="Shimano reel"
        onPhotoTap={onPhotoTap}
      />,
    );
    const open = screen.getByRole('button', { name: 'View photo 1 of 2 full screen' });
    const mouse = { pointerType: 'mouse', pointerId: 1, button: 0 };

    fireEvent.pointerDown(open, { ...mouse, clientX: 300 });
    fireEvent.pointerMove(open, { ...mouse, clientX: 150 });
    fireEvent.pointerUp(open, { ...mouse, clientX: 150 });
    fireEvent.click(open);
    expect(onPhotoTap).not.toHaveBeenCalled();
    expect(screen.getByText('2 / 2')).toBeInTheDocument();

    const second = screen.getByRole('button', { name: 'View photo 2 of 2 full screen' });
    fireEvent.pointerDown(second, { ...mouse, clientX: 300 });
    fireEvent.pointerUp(second, { ...mouse, clientX: 300 });
    fireEvent.click(second);
    expect(onPhotoTap).toHaveBeenCalledWith(1);
  });
});
