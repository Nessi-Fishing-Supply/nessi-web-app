import type { Metadata } from 'next';
import Link from 'next/link';
import ProsePage from '@/components/layout/prose-page';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What Nessi collects, why, and who else sees it.',
};

/**
 * A deliberate placeholder — see the note on the terms page. Everything under "What Nessi handles
 * today" is drawn from what the application actually does, so it can be checked against the code
 * rather than taken on faith. Tracked in `docs/launch-checklist.md` as a launch blocker.
 */
export default function PrivacyPage() {
  return (
    <ProsePage
      title="Privacy policy"
      intro="What Nessi collects, why, and who else sees it."
      notice="This policy has not been published yet. Nessi is pre-launch, and this document is being drafted with counsel. What follows describes current practice — it is a plain description, not a policy that has taken effect."
    >
      <h2>What Nessi handles today</h2>
      <ul>
        <li>
          <strong>Your account.</strong> Email address, name, and whatever you choose to put on your
          profile — a photograph, a location, a description. Your profile, your listings and your
          seller rating are public; your email address is not.
        </li>
        <li>
          <strong>What you list and buy.</strong> Listings, photographs, offers, orders and the
          shipping address attached to an order. A shipping address is shown to the seller of that
          order and to nobody else.
        </li>
        <li>
          <strong>Messages.</strong> Conversations between buyers and sellers are stored so both
          sides keep the thread. They are screened automatically for contact details and off-site
          payment, which is a safety measure, and they can be read by Nessi when a sale is disputed
          or a member is reported.
        </li>
        <li>
          <strong>Payments.</strong> Card details are handled by Stripe and never reach
          Nessi&rsquo;s servers. Nessi stores the fact of a payment, its amount and its status.
        </li>
        <li>
          <strong>Email.</strong> Transactional email — order updates, price-drop alerts you asked
          for, account notices — is sent through Resend.
        </li>
        <li>
          <strong>Traffic.</strong> Page views and performance measurements through Vercel
          Analytics, in aggregate.
        </li>
      </ul>

      <h2>Deleting your account</h2>
      <p>
        Account deletion is available from account settings. It removes your profile, your listings
        and every photograph you uploaded. Records that a completed sale legally requires — that an
        order happened, and for how much — survive it.
      </p>

      <h2>What will be here</h2>
      <p>
        The published policy will add the legal basis for each of the above, retention periods,
        every processor by name, and how to exercise a request for access, correction or erasure.
        Until then, the <Link href="/about">about page</Link> describes how Nessi works and the{' '}
        <Link href="/terms">terms page</Link> carries the same caveat as this one.
      </p>
    </ProsePage>
  );
}
