import type { Metadata } from 'next';
import Link from 'next/link';
import ProsePage from '@/components/layout/prose-page';

export const metadata: Metadata = {
  title: 'Terms of service',
  description: 'The terms that govern buying and selling on Nessi.',
};

/**
 * A deliberate placeholder.
 *
 * The footer links here from every public page, so the route has to exist — but the terms
 * themselves are a legal document, and inventing plausible-sounding clauses would be worse than
 * having no page at all: a buyer would read them and believe them. This page says what is actually
 * true today and nothing else. Tracked in `docs/launch-checklist.md` as a launch blocker.
 */
export default function TermsPage() {
  return (
    <ProsePage
      title="Terms of service"
      intro="The terms that govern buying and selling on Nessi."
      notice="These terms have not been published yet. Nessi is pre-launch, and this document is being drafted with counsel — nothing on this page is a contract, and no version of it has taken effect."
    >
      <h2>What applies in the meantime</h2>
      <p>
        Nessi is operating as an early service. Sales made on it are between the buyer and the
        seller; Nessi holds the payment, moves it when the sale completes, and is not itself a party
        to the sale.
      </p>

      <h2>What will be here</h2>
      <ul>
        <li>Who may open an account, and what closes one</li>
        <li>What may and may not be listed</li>
        <li>How a sale is formed, and when payment is released to the seller</li>
        <li>Returns, disputes and how a disagreement over an item is settled</li>
        <li>Fees, and how a change to them is announced</li>
        <li>Liability, and the limits of it</li>
      </ul>

      <h2>Until then</h2>
      <p>
        How Nessi actually handles a sale is described plainly on the{' '}
        <Link href="/about">about page</Link>, and how it handles your data on the{' '}
        <Link href="/privacy">privacy page</Link>. Both describe current practice rather than a
        commitment.
      </p>
    </ProsePage>
  );
}
