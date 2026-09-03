import React from 'react';
import { DM_Sans, DM_Serif_Display } from 'next/font/google';
import type { Viewport } from 'next';
import '@/styles/globals.scss';
import Providers from '@/libs/providers';
import AppShell from '@/features/shell/components/app-shell';
import { MODAL_ROOT_ID } from '@/features/shared/constants/dom-ids';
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
          <AppShell>{children}</AppShell>
          <div id={MODAL_ROOT_ID} />
        </Providers>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
