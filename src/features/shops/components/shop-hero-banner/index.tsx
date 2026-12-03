'use client';

import { useState } from 'react';
import Image from 'next/image';

interface ShopHeroBannerProps {
  src: string;
  shopName: string;
  className?: string;
}

/**
 * The public shop page's banner. When the image cannot load (an object removed from storage, a
 * dead link) it renders nothing, so the page falls back to the plain header instead of a broken
 * image frame.
 */
export default function ShopHeroBanner({ src, shopName, className }: ShopHeroBannerProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div className={className}>
      <Image
        src={src}
        alt={`${shopName} banner`}
        fill
        priority
        sizes="(max-width: 1280px) 100vw, 1280px"
        style={{ objectFit: 'cover' }}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
