import React from 'react';
import { DM_Sans, DM_Serif_Display } from 'next/font/google';
import '@/styles/globals.scss';
import Providers from '@/libs/providers';
import AppShell from '@/features/shell/components/app-shell';
import SiteFooter from '@/components/navigation/site-footer';
import { MODAL_ROOT_ID } from '@/features/shared/constants/dom-ids';
import { HEAD_SCRIPT } from '@/features/shell/early-actions/head-script';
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

/**
 * The whole document: `<html>`, fonts, providers, the app shell and the footer.
 *
 * It lives in its own module, not inline in `layout.tsx`, because two entry points render it:
 * the `(frontend)` root layout, and `app/global-not-found.tsx`. Next renders a global not-found
 * page WITHOUT any layout (it is how an unmatched URL gets a real HTTP 404 rather than a streamed
 * 200), so that file has to bring its own document — and bringing this one is what makes a
 * mistyped URL wear the top bar, the footer and the brand instead of a bare white page.
 */
export default function RootDocument({
  children,
  shellPathname,
}: Readonly<{
  children: React.ReactNode;
  /** The 404 document's fixed shell pathname (see `AppShell`'s `pathname`). */
  shellPathname?: string;
}>) {
  return (
    /* The font variables belong on <html>, not <body>.
       `src/styles/tokens.scss` declares --font-family-sans and --font-family-serif
       on `:root`, and each is `var(--font-dm-*), 'Name', fallback`. A custom property whose value
       references an undefined variable is invalid at computed-value time, and descendants inherit
       that invalid result rather than re-evaluating it — so while these lived on <body>, both
       tokens were dead for the whole document. The sans one was masked by dmSans.className setting
       font-family directly; the serif one had no mask, so every `var(--font-family-serif)` in the
       app silently rendered in DM Sans. */
    <html lang="en" className={`${dmSans.variable} ${dmSerif.variable}`}>
      <head>
        {/* Runs before any of the app's JavaScript: keeps a tap made before hydration (early
            actions) and records the viewer's time zone for server-rendered dates. */}
        <script dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} />
      </head>
      <body className={dmSans.className}>
        <Providers>
          {/* SiteFooter is passed as a slot, not imported by AppShell: AppShell is a client
              component, and the footer is static markup that has no business in the bundle. */}
          <AppShell footer={<SiteFooter />} pathname={shellPathname}>
            {children}
          </AppShell>
          <div id={MODAL_ROOT_ID} />
        </Providers>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
