import React, { Suspense } from 'react';
import { DM_Sans, DM_Serif_Display } from 'next/font/google';
import type { Viewport } from 'next';
import '@/styles/globals.scss';
import Navbar from '@/components/navigation/navbar';
import OnboardingBanner from '@/components/navigation/onboarding-banner';
import SessionEffects from '@/features/shell/components/session-effects';
import AuthQueryListener from '@/features/shell/components/auth-query-listener';
import AuthModals from '@/features/shell/components/auth-modals';
import Providers from '@/libs/providers';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

const dmSans = DM_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-dm-sans',
  weight: ['300', '400', '500', '600', '700'],
});

const dmSerif = DM_Serif_Display({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-dm-serif',
  weight: '400',
});

export { metadata } from './metadata';

// viewportFit: 'cover' turns on env(safe-area-inset-*) on iOS. Every bottom-anchored element pads with
// --shell-bottom-safe (src/styles/globals.scss) in this same change so nothing sits under the home indicator.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1e4a40', // --color-primary-500 (CSS tokens are not reachable from metadata)
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${dmSans.variable} ${dmSans.className} ${dmSerif.variable}`}>
        <Providers>
          <Navbar />
          <OnboardingBanner />
          <SessionEffects />
          <Suspense fallback={null}>
            <AuthQueryListener />
          </Suspense>
          {children}
          <AuthModals />
          <div id="modal-root"></div>
        </Providers>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
