import { Suspense } from 'react';
import type { Metadata } from 'next';
import CheckoutFlow from '@/features/checkout/components/checkout-flow';

export const metadata: Metadata = {
  title: 'Checkout',
  robots: { index: false, follow: false },
};

// Signed-in only: src/proxy.ts sends a guest to sign in and back here.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <CheckoutFlow />
    </Suspense>
  );
}
