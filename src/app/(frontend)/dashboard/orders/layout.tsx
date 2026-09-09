import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Your orders',
};

export default function OrdersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
