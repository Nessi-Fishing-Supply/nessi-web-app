import CartPage from './cart-page';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Your cart',
};

export default function Page() {
  return <CartPage />;
}
