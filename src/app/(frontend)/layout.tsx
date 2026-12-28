import React from 'react';
import type { Viewport } from 'next';
import RootDocument from './root-document';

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
  return <RootDocument>{children}</RootDocument>;
}
