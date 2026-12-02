import type { Metadata } from 'next';
import Link from 'next/link';
import ProsePage from '@/components/layout/prose-page';

export const metadata: Metadata = {
  title: 'Help',
  description:
    'Answers to what buyers and sellers ask before trusting Nessi: when the money moves, what happens if gear is not as described, and how to reach a person.',
};

/**
 * The contact address is the one the report-a-problem route emails each report to and names in
 * its refusals (`api/orders/[id]/report-problem`), so the two cannot disagree. There is no support
 * inbox in `.env.local.example` or the email feature; if it changes, change it in both places.
 */
const SUPPORT_EMAIL = 'support@nessifishingsupply.com';

export default function HelpPage() {
  return (
    <ProsePage
      title="Help"
      intro="The questions people ask before they trust a new marketplace with their money or their gear."
      notice={
        <>
          Need a person? Write to <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> and
          include your order if you have one. If something is wrong with an order, write before your
          three-day check window ends.
        </>
      }
    >
      <h2>Is my payment safe?</h2>
      <p>
        You pay by card through Stripe, and Nessi holds the money. It is not sent to the seller when
        you pay, only after you have the gear and confirm it. The full walk-through is on{' '}
        <Link href="/buying">How buying works</Link>.
      </p>

      <h2>When does the seller get paid?</h2>
      <p>
        When the buyer confirms the gear arrived as described. Once an order is marked delivered the
        buyer has three days to check it; if they say nothing in that time, it is confirmed for
        them. Sellers can see how this works from their side on{' '}
        <Link href="/sell">How selling works</Link>.
      </p>

      <h2>What if it is not as described?</h2>
      <p>
        Do not confirm the order. Open it from your orders and tap “Report a problem” within the
        three days. The payment is held from that moment, and a person looks at it and emails you.
        We decide each case by hand, so we cannot promise a particular outcome in advance, and we
        cannot reopen an order once it has been confirmed.
      </p>

      <h2>What if it never arrives?</h2>
      <p>
        The seller adds a carrier and tracking number when they ship, and you can follow it from
        your order. If the tracking stalls, message the seller first; if that gets nowhere, report
        it from the order (“Report a problem”, then “Never arrived”) and we will hold the payment
        while we look into it.
      </p>

      <h2>What does it cost?</h2>
      <p>
        Selling costs six percent when something sells, and 99&cent; on anything under $15. There is
        no listing fee. The fee calculator on the <Link href="/sell">selling page</Link> shows
        exactly what you would keep at any price. Shipping is set by the seller on each listing and
        shown before you pay.
      </p>

      <h2>Can I make an offer?</h2>
      <p>
        Yes, from the listing, at 70% of the asking price or more. The seller has 24 hours to
        accept, decline or counter, and an accepted offer has to be paid for within four hours.
      </p>

      <h2>Who am I buying from?</h2>
      <p>
        Every seller is a member or a shop with a profile you can read before you buy. Keep your
        conversation on Nessi: messages are filtered for phone numbers and email addresses, and a
        deal made outside Nessi is not covered by the payment hold.
      </p>
    </ProsePage>
  );
}
