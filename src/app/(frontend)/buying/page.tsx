import type { Metadata } from 'next';
import BuyingPage from './buying-page';

export const metadata: Metadata = {
  title: 'How Buying Works',
  description:
    'How buying used fishing gear on Nessi works: your payment is held until the gear arrives, you get three days to check it, and the seller is paid after.',
};

export default function Page() {
  return <BuyingPage />;
}
