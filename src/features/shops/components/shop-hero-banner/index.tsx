'use client';

import { useState } from 'react';
import Photo from '@/components/media/photo';

interface ShopHeroBannerProps {
  src: string;
  shopName: string;
  className?: string;
}

/**
 * The public shop page's banner. When the image cannot load (an object removed from storage, a
 * dead link) it renders nothing, so the page falls back to the plain header instead of a broken
 * image frame.
 *
 * It is the shop page's LCP element at every width, so it is the page's one preloaded image (the
 * first card takes it only when a shop has no banner). It is as wide as the page column, 1360px
 * at most.
 */
export default function ShopHeroBanner({ src, shopName, className }: ShopHeroBannerProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div className={className}>
      <Photo
        src={src}
        alt={`${shopName} banner`}
        fill
        preload
        data-lcp="shop-hero"
        sizes="(max-width: 1439px) 100vw, 1360px"
        style={{ objectFit: 'cover' }}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
