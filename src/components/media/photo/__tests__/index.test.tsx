/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import Photo from '../index';

// `next/image` is replaced by a plain <img> in vitest.setup.mts, so what these tests read is the
// attributes Photo hands the image: data-photo (its fade phase), fetchpriority and loading.

let complete = false;
let reducedMotion = false;

beforeEach(() => {
  complete = false;
  reducedMotion = false;
  Object.defineProperty(HTMLImageElement.prototype, 'complete', {
    configurable: true,
    get: () => complete,
  });
  Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
    configurable: true,
    get: () => (complete ? 400 : 0),
  });
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('reduce') ? reducedMotion : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Photo', () => {
  it('holds an image that is still loading at opacity 0, then fades it in when it arrives', () => {
    render(<Photo src="/a.webp" alt="Reel" fill sizes="200px" />);
    const img = screen.getByRole('img', { name: 'Reel' });

    expect(img).toHaveAttribute('data-photo', 'pending');
    fireEvent.load(img);
    expect(img).toHaveAttribute('data-photo', 'loaded');
  });

  it('never fades an image that is already decoded at mount (cache, back navigation)', () => {
    complete = true;
    render(<Photo src="/a.webp" alt="Reel" fill sizes="200px" />);
    const img = screen.getByRole('img', { name: 'Reel' });

    expect(img).not.toHaveAttribute('data-photo');
    fireEvent.load(img);
    expect(img).not.toHaveAttribute('data-photo');
  });

  it('never fades the preloaded image, and marks it high priority and eager', () => {
    render(<Photo src="/hero.webp" alt="Hero" fill sizes="100vw" preload />);
    const img = screen.getByRole('img', { name: 'Hero' });

    expect(img).not.toHaveAttribute('data-photo');
    expect(img).toHaveAttribute('fetchpriority', 'high');
    fireEvent.load(img);
    expect(img).not.toHaveAttribute('data-photo');
  });

  it('is lazy and carries no priority unless it is the preloaded image', () => {
    render(<Photo src="/a.webp" alt="Reel" fill sizes="200px" />);
    const img = screen.getByRole('img', { name: 'Reel' });

    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).not.toHaveAttribute('fetchpriority');
  });

  it('does nothing under prefers-reduced-motion: the photo shows the moment it arrives', () => {
    reducedMotion = true;
    render(<Photo src="/a.webp" alt="Reel" fill sizes="200px" />);
    const img = screen.getByRole('img', { name: 'Reel' });

    expect(img).not.toHaveAttribute('data-photo');
    fireEvent.load(img);
    expect(img).not.toHaveAttribute('data-photo');
  });

  it('swaps to the fallback when the thumbnail is missing, and still fades it in', () => {
    render(<Photo src="/thumbs/a.webp" fallbackSrc="/a.webp" alt="Reel" fill sizes="200px" />);
    const img = screen.getByRole('img', { name: 'Reel' });

    fireEvent.error(img);
    expect(img).toHaveAttribute('src', '/a.webp');
    expect(img).toHaveAttribute('data-photo', 'pending');
    fireEvent.load(img);
    expect(img).toHaveAttribute('data-photo', 'loaded');
  });

  it('reveals the frame when an image fails with nothing to fall back to', () => {
    render(<Photo src="/missing.webp" alt="Reel" fill sizes="200px" />);
    const img = screen.getByRole('img', { name: 'Reel' });

    fireEvent.error(img);
    expect(img).toHaveAttribute('data-photo', 'loaded');
  });

  it('keeps the focal point in view: focus becomes object-position', () => {
    render(<Photo src="/a.webp" alt="Reel" fill sizes="200px" focus={{ x: 20, y: 80 }} />);
    expect(screen.getByRole('img', { name: 'Reel' }).style.objectPosition).toBe('20% 80%');
  });

  it('adds the focal point to the caller style instead of replacing it', () => {
    render(
      <Photo
        src="/a.webp"
        alt="Reel"
        fill
        sizes="200px"
        style={{ objectFit: 'cover' }}
        focus={{ x: 0, y: 100 }}
      />,
    );
    const img = screen.getByRole('img', { name: 'Reel' });
    expect(img.style.objectFit).toBe('cover');
    expect(img.style.objectPosition).toBe('0% 100%');
  });

  it('sets no position when focus is absent, null or the center', () => {
    const { rerender } = render(<Photo src="/a.webp" alt="Reel" fill sizes="200px" />);
    const img = screen.getByRole('img', { name: 'Reel' });
    expect(img.style.objectPosition).toBe('');

    rerender(<Photo src="/a.webp" alt="Reel" fill sizes="200px" focus={null} />);
    expect(img.style.objectPosition).toBe('');

    rerender(<Photo src="/a.webp" alt="Reel" fill sizes="200px" focus={{ x: 50, y: 50 }} />);
    expect(img.style.objectPosition).toBe('');
  });

  it('still calls the caller onLoad', () => {
    const onLoad = vi.fn();
    render(<Photo src="/a.webp" alt="Reel" fill sizes="200px" onLoad={onLoad} />);
    fireEvent.load(screen.getByRole('img', { name: 'Reel' }));
    expect(onLoad).toHaveBeenCalledTimes(1);
  });
});
