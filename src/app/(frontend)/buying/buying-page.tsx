import Link from 'next/link';
import Button from '@/components/controls/button';
import Band from '@/components/layout/band';
import Container from '@/components/layout/container';
import styles from './buying-page.module.scss';

/**
 * How buying runs, in the order it happens.
 *
 * The buyer-side twin of `/sell`. Every line is checkable against the code, and where the code does
 * less than a marketplace might, the copy says less:
 *  - payment is captured by Stripe into escrow (`escrow_status = 'held'`) and only moves to the
 *    seller on the buyer's accept or the auto-release (src/features/orders/CLAUDE.md);
 *  - the seller adds carrier and tracking when marking shipped, and the buyer is emailed;
 *  - the verification window is 3 days from the delivered mark (`verification_deadline`);
 *  - a dispute is resolved by hand. There is deliberately NO "money-back guarantee" here: nothing
 *    in the code refunds automatically.
 * Offers: >= 70% of the asking price, 24h for the seller to answer, 4h to check out once accepted
 * (src/features/messaging/utils/offer-validation.ts). Checkout holds the item for 10 minutes
 * (src/features/reservations). If any of these change, change this page.
 */
const STEPS = [
  {
    n: '01',
    title: 'Find It',
    body: 'Search by name or brand, or browse by category. Every listing shows the photos, the condition in the seller’s own words, the price and what shipping costs.',
  },
  {
    n: '02',
    title: 'Pay',
    body: 'Pay by card, through Stripe. Nessi holds the money; it is not sent to the seller yet. While you check out, the gear is held for you for ten minutes so nobody else buys it first.',
  },
  {
    n: '03',
    title: 'It Ships',
    body: 'The seller packs it and adds the carrier and tracking number. You get an email when it ships, and the tracking sits on your order under Orders in your account.',
  },
  {
    n: '04',
    title: 'Check It',
    body: 'When your order is marked delivered you have three days to look it over. If it is what was described, tap “Item Arrived as Described”.',
  },
  {
    n: '05',
    title: 'Seller Is Paid',
    body: 'The money goes to the seller when you confirm. If you say nothing, the order is confirmed for you once the three days are up, and it is released then.',
  },
];

const FACTS = [
  { label: 'Check Window', value: '3 days', note: 'From the day it is marked delivered.' },
  { label: 'Checkout Hold', value: '10 min', note: 'The gear is yours while you pay.' },
  { label: 'Lowest Offer', value: '70%', note: 'Of the asking price.' },
  { label: 'Seller Replies', value: '24 hours', note: 'Or the offer lapses.' },
];

export default function BuyingPage() {
  return (
    <div>
      <Band tone="forest" space="lg" as="section" aria-labelledby="buying-title">
        <Container className={styles.heroInner}>
          <p className={styles.eyebrow}>Buying on Nessi</p>
          <h1 id="buying-title" className={styles.heroTitle}>
            Pay now. <em>The seller is paid when you have it.</em>
          </h1>
          <p className={styles.heroBody}>
            You are buying from another angler you have never met. So the money waits: Nessi holds
            your payment until the gear is in your hands and you have had a look at it.
          </p>
          <div className={styles.heroActions}>
            <Button href="/search" variant="secondary">
              Browse Gear
            </Button>
            <Button href="/help" variant="inverse">
              Get Help
            </Button>
          </div>
        </Container>
      </Band>

      <Band as="section" aria-labelledby="buying-how">
        <Container>
          <h2 id="buying-how" className={styles.sectionTitle}>
            How a Purchase Runs
          </h2>
          <ol className={styles.steps}>
            {STEPS.map((step) => (
              <li key={step.n} className={styles.step}>
                <span className={styles.stepNumber} aria-hidden="true">
                  {step.n}
                </span>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p className={styles.stepBody}>{step.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </Band>

      <Band tone="raised" as="section" aria-labelledby="buying-numbers">
        <Container>
          <h2 id="buying-numbers" className={styles.sectionTitle}>
            The Numbers
          </h2>
          <dl className={styles.facts}>
            {FACTS.map((fact) => (
              <div key={fact.label} className={styles.fact}>
                <dt className={styles.factLabel}>{fact.label}</dt>
                <dd className={styles.factValue}>{fact.value}</dd>
                <dd className={styles.factNote}>{fact.note}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </Band>

      <Band as="section" aria-labelledby="buying-wrong">
        <Container className={styles.split}>
          <h2 id="buying-wrong" className={styles.sectionTitle}>
            If It Is Not as Described
          </h2>
          <div className={styles.prose}>
            <p>
              Do not tap “Item Arrived as Described”. Instead, open the order and tap “Report a
              Problem” before your three days are up: say what went wrong and describe it. That
              holds the payment straight away, so the seller is not paid while we look. Keep
              photographs of what you received; we will ask for them by email.
            </p>
            <p>
              A person at Nessi looks at each of these by hand and decides how to settle it. We do
              not promise an automatic refund, and we will not guess: the point of the three days is
              that you have time to raise it while the money is still held.
            </p>
            <p>
              Once you confirm, or the three days pass, the money has gone to the seller and it
              cannot be called back through Nessi, so take the look seriously.
            </p>
          </div>
        </Container>
      </Band>

      <Band tone="raised" as="section" aria-labelledby="buying-talk">
        <Container className={styles.split}>
          <h2 id="buying-talk" className={styles.sectionTitle}>
            Offers and Messages
          </h2>
          <div className={styles.prose}>
            <p>
              Ask the seller anything from the listing: more photos, how the reel sounds, whether
              the rod has been repaired. Messages stay on Nessi, and we filter out phone numbers and
              email addresses and nudge anyone who tries to take a deal elsewhere. That is what
              keeps the payment protection on.
            </p>
            <p>
              Prefer to haggle? Make an offer from the listing, at 70% of the asking price or more.
              The seller has 24 hours to accept, decline or counter. If they accept, you have four
              hours to check out at the agreed price before the offer lapses.
            </p>
          </div>
          <p className={styles.closing}>
            Questions we have not answered? <Link href="/help">Help</Link> has the rest. Selling
            instead? <Link href="/sell">How Selling Works</Link>.
          </p>
        </Container>
      </Band>
    </div>
  );
}
