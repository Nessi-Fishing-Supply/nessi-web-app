import type { ImageLoaderProps } from 'next/image';

/**
 * A `next/image` loader for a photo stored in two sizes: a small `src` (a listing's `thumbs/`
 * variant) and a `largeSrc` (the full photo). Every srcset candidate up to `srcMaxWidth` is
 * transformed from the small file; every wider one from the large file, so a high-density screen
 * never gets an upscaled thumbnail and a phone never makes the optimizer shrink a 2000px source.
 *
 * It builds exactly the URL Next's default loader builds (`/_next/image?url=&w=&q=`), so the
 * optimizer, `remotePatterns`, `qualities` and the cache all still apply. 75 is the one quality in
 * `next.config.mjs`.
 */
export function photoLoader(largeSrc: string, srcMaxWidth: number) {
  return ({ src, width, quality }: ImageLoaderProps) => {
    const source = width > srcMaxWidth ? largeSrc : src;
    return `/_next/image?url=${encodeURIComponent(source)}&w=${width}&q=${quality ?? 75}`;
  };
}
