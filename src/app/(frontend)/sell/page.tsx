import type { Metadata } from 'next';
import SellPage from './sell-page';

export const metadata: Metadata = {
  title: 'Sell your fishing gear',
  description:
    'Sell used fishing gear on Nessi. Six percent when it sells, nothing before that, and the buyer’s payment is held until the gear arrives.',
};

export default function Page() {
  return <SellPage />;
}
