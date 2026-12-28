import { describe, it, expect } from 'vitest';
import { listingThumbnail, listingThumbnailUrl } from '../listing-thumbnail';

const BASE = 'https://abc.supabase.co/storage/v1/object/public/listing-images';
const FULL = `${BASE}/user-1/listing-1/photo-1.webp`;
const THUMB = `${BASE}/user-1/listing-1/thumbs/photo-1.webp`;

describe('listingThumbnailUrl', () => {
  it('derives the thumbs/ variant the upload route writes beside a full listing photo', () => {
    expect(listingThumbnailUrl(FULL)).toBe(THUMB);
  });

  it('works against the local Storage host too', () => {
    expect(
      listingThumbnailUrl(
        'http://127.0.0.1:54421/storage/v1/object/public/listing-images/u/l/p.webp',
      ),
    ).toBe('http://127.0.0.1:54421/storage/v1/object/public/listing-images/u/l/thumbs/p.webp');
  });

  it('leaves a URL that is already a thumbnail alone', () => {
    expect(listingThumbnailUrl(THUMB)).toBe(THUMB);
  });

  it('returns null for a photo that has no thumbnail: seed photography, other buckets', () => {
    expect(listingThumbnailUrl('https://images.unsplash.com/photo-1?w=1200')).toBeNull();
    expect(
      listingThumbnailUrl(
        'https://abc.supabase.co/storage/v1/object/public/profile-assets/members/u/avatar.webp',
      ),
    ).toBeNull();
    // Not the {user}/{listing}/{file} shape the upload route writes.
    expect(listingThumbnailUrl(`${BASE}/loose-file.webp`)).toBeNull();
  });

  it('returns null for nothing and for a string that is not a URL', () => {
    expect(listingThumbnailUrl(null)).toBeNull();
    expect(listingThumbnailUrl(undefined)).toBeNull();
    expect(listingThumbnailUrl('')).toBeNull();
    expect(listingThumbnailUrl('not a url')).toBeNull();
  });
});

describe('listingThumbnail', () => {
  // The thumbnail is 512px wide: any candidate wider than that loads the full photo instead.
  const PAIRED = { src: THUMB, fallbackSrc: FULL, largeSrc: FULL, srcMaxWidth: 512 };

  it('prefers the stored thumbnail, with the full photo as the fallback and the wide source', () => {
    expect(listingThumbnail(FULL, THUMB)).toEqual(PAIRED);
  });

  it('derives the thumbnail when none was stored, falling back to the full photo', () => {
    expect(listingThumbnail(FULL)).toEqual(PAIRED);
    expect(listingThumbnail(FULL, null)).toEqual(PAIRED);
  });

  it('uses the full photo, with no fallback, when there is no thumbnail to be had', () => {
    const seed = 'https://images.unsplash.com/photo-1?w=1200';
    expect(listingThumbnail(seed)).toEqual({ src: seed, fallbackSrc: undefined });
  });

  it('returns null when there is no photo at all', () => {
    expect(listingThumbnail(null)).toBeNull();
    expect(listingThumbnail(undefined, undefined)).toBeNull();
  });

  it('uses a stored thumbnail even when the full URL is missing', () => {
    expect(listingThumbnail(null, THUMB)).toEqual({ src: THUMB, fallbackSrc: undefined });
  });
});
