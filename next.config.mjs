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

  images: {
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
