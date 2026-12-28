import Image from 'next/image';
import Band from '@/components/layout/band';
import Container from '@/components/layout/container';
import FeeCalculator from '@/features/listings/components/fee-calculator';
import SellHeroActions from './sell-hero-actions';
import styles from './sell-page.module.scss';

/**
 * How a sale actually runs, in three steps.
 *
 * Every line here is checkable against `src/features/orders/` — paid → shipped → delivered →
 * verification → released, with a cron that releases on its own if the buyer goes quiet. A seller
 * deciding whether to trust a marketplace with their gear is asking exactly this, and the answer is
 * the product's one real differentiator, so it goes above the fee table rather than below it.
 */
const STEPS = [
  {
    n: '01',
    title: 'List It',
    body: 'Photographs, a price, and a few honest lines about how hard you fished it. Five minutes, and nothing to pay to put it up.',
  },
  {
    n: '02',
    title: 'It Sells',
    body: 'The buyer pays and Nessi holds the money. You get the address, you ship, and the hold stays put until the gear lands.',
  },
  {
    n: '03',
    title: 'The Hold Releases',
    body: 'When the buyer has it in hand and says it is what you described, or on its own if they go quiet. Payouts to your bank are coming soon; until then, released money waits for you on Nessi.',
  },
];

export default function SellPage() {
  return (
    <div>
      <section className={styles.hero} aria-labelledby="sell-hero-title">
        <Image
          src="/editorial/sell-hero.jpg"
          alt=""
          fill
          preload
          fetchPriority="high"
          sizes="100vw"
          className={styles.heroPhoto}
          // The reels are along the bottom of the photograph; a wide desktop hero cut centered
          // showed sky and wake and lost them. Anchoring lower keeps them in every width.
          style={{ objectFit: 'cover', objectPosition: 'center 70%' }}
        />
        {/* Plateau then fade. The copy sits well off the base edge, which is the only place a
            plain `to top` gradient reaches full strength — and this photograph has a bright sky
            and brighter water, so there is no dark half to hide behind. */}
        <div className={styles.heroScrim} aria-hidden="true" />

        <Container className={styles.heroInner}>
          <p className={styles.eyebrow}>Selling on Nessi</p>
          <h1 id="sell-hero-title" className={styles.heroTitle}>
            Somebody is looking for <em>the rod you stopped fishing.</em>
          </h1>
          <p className={styles.heroBody}>
            Six percent when it sells — 99&cent; on anything under $15 — and nothing at all before
            that. No listing fee, no monthly fee, no charge for sitting there.
          </p>
          <SellHeroActions />
        </Container>
      </section>

      <Band as="section" aria-labelledby="sell-how">
        <Container>
          <h2 id="sell-how" className={styles.sectionTitle}>
            How a Sale Runs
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

      <Band tone="raised" as="section" aria-labelledby="sell-fees">
        <Container className={styles.split}>
          <h2 id="sell-fees" className={styles.sectionTitle}>
            What You Keep
          </h2>
          <p className={styles.sectionLead}>
            Put in a price and the arithmetic is right there. The same calculator runs on every
            listing you write.
          </p>
          {/* The page's real asset. It shows Nessi's actual tiered fee and what the other places
              you might list would take, which is an argument you can check rather than a claim. */}
          <FeeCalculator editable comparison />
        </Container>
      </Band>

      {/* No closing CTA. The site footer opens on "Got gear that deserves another season?" with a
          Sell button, so a second one here would be the same pitch twice in a row — the stutter
          that came off Home for the same reason. The hero carries this page's ask. */}
    </div>
  );
}
