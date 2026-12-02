import { Suspense } from 'react';
import type { Metadata } from 'next';
import CheckoutComplete from '@/features/checkout/components/checkout-complete';

export const metadata: Metadata = {
  title: 'Order confirmation',
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CheckoutComplete />
    </Suspense>
  );
}
