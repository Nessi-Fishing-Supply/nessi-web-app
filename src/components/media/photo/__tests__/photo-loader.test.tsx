/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

import Photo from '../index';
import { photoLoader } from '../photo-loader';

// A next/image stand-in that, like the real one, builds every srcset candidate through `loader`
// when one is given, so the test reads which source each width would fetch.
vi.mock('next/image', () => ({
  default: ({ loader, src, alt }: Record<string, any>) => {
    const widths = [160, 384, 512, 640, 1080];
    const url = (width: number) =>
      loader ? loader({ src, width, quality: undefined }) : `default:${src}:${width}`;
    return React.createElement('img', {
      src: url(1080),
      srcSet: widths.map((width) => `${url(width)} ${width}w`).join(', '),
      alt,
    });
  },
}));

afterEach(cleanup);

const THUMB = 'https://x.supabase.co/storage/v1/object/public/listing-images/u/l/thumbs/p.webp';
const FULL = 'https://x.supabase.co/storage/v1/object/public/listing-images/u/l/p.webp';

describe('photoLoader', () => {
  const load = photoLoader(FULL, 512);

  it('keeps the Next image optimizer in the path', () => {
    expect(load({ src: THUMB, width: 384 })).toBe(
      `/_next/image?url=${encodeURIComponent(THUMB)}&w=384&q=75`,
    );
  });

  it('serves the thumbnail up to its own width and never upscales it', () => {
    expect(load({ src: THUMB, width: 512 })).toContain(encodeURIComponent(THUMB));
    expect(load({ src: THUMB, width: 640 })).toBe(
      `/_next/image?url=${encodeURIComponent(FULL)}&w=640&q=75`,
    );
  });

  it('passes an explicit quality through', () => {
    expect(load({ src: THUMB, width: 160, quality: 75 })).toMatch(/&q=75$/);
  });
});

describe('Photo with a large source', () => {
  it('loads the thumbnail for narrow candidates and the full photo for wide ones', () => {
    render(<Photo src={THUMB} largeSrc={FULL} srcMaxWidth={512} alt="Reel" fill sizes="50vw" />);
    const srcSet = screen.getByRole('img', { name: 'Reel' }).getAttribute('srcset') ?? '';
    const byWidth = Object.fromEntries(
      srcSet.split(', ').map((entry) => {
        const [url, width] = entry.split(' ');
        return [width, decodeURIComponent(url)];
      }),
    );
    expect(byWidth['512w']).toContain(THUMB);
    expect(byWidth['640w']).toContain(FULL);
    expect(byWidth['1080w']).toContain(FULL);
  });

  it('uses the default loader when there is no large source', () => {
    render(<Photo src={FULL} alt="Reel" fill sizes="50vw" />);
    expect(screen.getByRole('img', { name: 'Reel' }).getAttribute('srcset')).toContain('default:');
  });
});
