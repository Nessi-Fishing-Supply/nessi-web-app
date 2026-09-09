import React from 'react';
import { DM_Sans, DM_Serif_Display } from 'next/font/google';
import type { Viewport } from 'next';
import '@/styles/globals.scss';
import Providers from '@/libs/providers';
import AppShell from '@/features/shell/components/app-shell';
import SiteFooter from '@/components/navigation/site-footer';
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
    /* The font variables belong on <html>, not <body>.
       `src/styles/variables/typography.scss` declares --font-family-sans and --font-family-serif
       on `:root`, and each is `var(--font-dm-*), 'Name', fallback`. A custom property whose value
       references an undefined variable is invalid at computed-value time, and descendants inherit
       that invalid result rather than re-evaluating it — so while these lived on <body>, both
       tokens were dead for the whole document. The sans one was masked by dmSans.className setting
       font-family directly; the serif one had no mask, so every `var(--font-family-serif)` in the
       app silently rendered in DM Sans. */
    <html lang="en" className={`${dmSans.variable} ${dmSerif.variable}`}>
      <body className={dmSans.className}>
        <Providers>
          {/* SiteFooter is passed as a slot, not imported by AppShell: AppShell is a client
              component, and the footer is static markup that has no business in the bundle. */}
          <AppShell footer={<SiteFooter />}>{children}</AppShell>
          <div id={MODAL_ROOT_ID} />
        </Providers>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
