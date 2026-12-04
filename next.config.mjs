/** @type {import('next').NextConfig} */
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// True only when the app is pointed at a local Supabase stack. Next 16's image optimizer refuses
// to fetch from a private address (127.0.0.1, localhost) unless told to, so the local Storage
// patterns below would still render broken without it. Never true against a hosted project.
const usesLocalSupabase = /^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
);

const nextConfig = {
  reactStrictMode: true,

  experimental: {
    proxyClientMaxBodySize: '25mb',
    // Branded 404 (with a real 404 status) for URLs that match no route: app/global-not-found.tsx.
    globalNotFound: true,
  },

  sassOptions: {
    sourceMap: true,
    includePaths: [path.join(__dirname, 'src/styles')],
  },

  // Every candidate width is one optimizer transformation per source photo (billed on Vercel), so
  // the lists are cut to the widths the app actually renders. See the root CLAUDE.md "Image
  // Handling Standards" for the `sizes` each surface passes.
  images: {
    // Full-width images (heroes, the gallery on a phone). Capped at 1920: the largest stored
    // source is 2000px (listing photos; banners are 1200, heroes 1200–2000), and the optimizer
    // never enlarges, so 2048 and 3840 were the same picture transformed and cached again.
    deviceSizes: [640, 828, 1080, 1200, 1920],
    // Everything narrower than a phone screen, at DPR 1–3: 48 (avatars, 48px ticker rows at 1x),
    // 64 (gallery thumbnails), 96, 160 (48–52px rows at 3x), 256, 384 (card photos at 2x on
    // desktop) and 512 (a phone card photo at 3x). The 512px `thumbs/` variant covers every one;
    // `Photo` builds wider candidates from the full photo (`largeSrc`).
    imageSizes: [48, 64, 96, 160, 256, 384, 512],
    // Required since Next 16. One quality: every `quality` prop would otherwise be its own cache
    // entry. The upload routes' q70–q85 apply to the stored file, not to this.
    qualities: [75],
    // WebP only. The Next docs still recommend WebP for most workloads: AVIF encodes ~50% slower
    // on a cache miss and each format is a separate transformation and cache entry, for ~20%
    // fewer bytes. Revisit with field data once the width list above has cut the variant count.
    formats: ['image/webp'],
    // 31 days. Safe because every source URL changes when its image does: listing photos are
    // uuid-named and never overwritten, and avatars and banners (overwritten in place) carry a
    // `?v=<upload time>` the upload routes append. The optimizer has no invalidation, so a URL
    // that changed content without changing would be stale for this long.
    minimumCacheTTL: 2678400,
    dangerouslyAllowLocalIP: usesLocalSupabase,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        // Message photos: the message-images bucket is private and the API hands out short-lived
        // signed URLs (src/features/messaging/services/message-images-server.ts).
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/sign/**',
      },
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
        pathname: '/7.x/**',
      },
      {
        // Local seed photography only (supabase/seed.sql). Real listing photos are uploaded to
        // Supabase Storage by the listing routes and served from the pattern above; nothing in
        // production writes an Unsplash URL.
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
      // Local development only: the local Supabase stack (`supabase start`) serves Storage over
      // plain http on port 54421. Without these, every uploaded listing photo and avatar renders
      // broken in a locally served app. Nothing in production is served from these hosts.
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '54421',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '54421',
        pathname: '/storage/v1/object/sign/**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '54421',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '54421',
        pathname: '/storage/v1/object/sign/**',
      },
    ],
  },

  turbopack: {
    rules: {
      '*.svg': {
        loaders: ['@svgr/webpack'],
        as: '*.js',
      },
    },
  },
};

export default nextConfig;
