import type { IconType } from 'react-icons';
import {
  HiOutlineClock,
  HiOutlineLocationMarker,
  HiOutlineLockClosed,
  HiOutlineShoppingBag,
  HiOutlineSupport,
  HiOutlineTruck,
} from 'react-icons/hi';
import Button from '@/components/controls/button';
import Panel from '@/components/layout/panel';
import SectionHeader from '@/components/layout/section-header';
import type { BuyingFact } from '../derive';
import styles from './storefront-buying.module.scss';

/**
 * What is true of every purchase on Nessi, whoever the seller is. The same three claims, in the
 * same words, as Home's trust panel (editorial/components/trust-strip) and `/buying`, and each is
 * one the orders code makes true (src/features/orders/CLAUDE.md): the payment is captured into
 * escrow and released on the buyer's accept or when the window closes; the window is three days
 * from the delivered mark; "Report a problem" inside it holds the payment while a person at Nessi
 * decides. There is deliberately no refund promise: nothing refunds automatically. If the escrow
 * rules change, change all three places.
 */
const POINTS: { icon: IconType; title: string; body: string }[] = [
  {
    icon: HiOutlineLockClosed,
    title: 'Your Payment Is Held',
    body: 'You pay by card and Nessi keeps the money. The seller does not have it yet.',
  },
  {
    icon: HiOutlineClock,
    title: 'Three Days to Check It',
    body: 'Once it is marked delivered you have three days to look it over. The seller is paid after.',
  },
  {
    icon: HiOutlineSupport,
    title: 'A Person Settles Problems',
    body: 'Report a problem in those three days and the payment stays held while someone at Nessi looks into it.',
  },
];

const FACT_ICONS: Record<BuyingFact['id'], IconType> = {
  'ships-from': HiOutlineLocationMarker,
  'free-shipping': HiOutlineTruck,
  'local-pickup': HiOutlineShoppingBag,
};

interface StorefrontBuyingProps {
  /** The section's id, the in-page nav's "Buying" target. */
  id: string;
  shopName: string;
  /** `getBuyingFacts`: what this shop's listings say about shipping and pickup. May be empty. */
  facts: BuyingFact[];
}

/**
 * "Buying from this shop": Nessi's own rules for every purchase, then what this shop's listings
 * actually offer. The shop has nowhere to write a policy yet, so nothing here is one: the second
 * block only counts listings ("Free shipping on 4 of 5 items") and is left out when there is
 * nothing to count.
 */
export default function StorefrontBuying({ id, shopName, facts }: StorefrontBuyingProps) {
  return (
    <section id={id} className={styles.section} aria-labelledby="shop-buying-heading">
      <Panel tone="band">
        <SectionHeader
          id="shop-buying-heading"
          eyebrow="Every Purchase on Nessi"
          title={`Buying from ${shopName}`}
          size="md"
        />

        <ul className={styles.points}>
          {POINTS.map(({ icon: Icon, title, body }) => (
            <li key={title} className={styles.point}>
              <span className={styles.icon} aria-hidden="true">
                <Icon />
              </span>
              <h3 className={styles.pointTitle}>{title}</h3>
              <p className={styles.pointBody}>{body}</p>
            </li>
          ))}
        </ul>

        <div className={styles.foot}>
          {facts.length > 0 && (
            <div className={styles.shop}>
              <h3 className={styles.shopTitle}>From This Shop’s Listings</h3>
              <ul className={styles.facts}>
                {facts.map((fact) => {
                  const Icon = FACT_ICONS[fact.id];
                  return (
                    <li key={fact.id} className={styles.fact}>
                      <Icon className={styles.factIcon} aria-hidden="true" />
                      {fact.text}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <Button href="/buying" variant="ghost" className={styles.more}>
            How Buying Works
          </Button>
        </div>
      </Panel>
    </section>
  );
}
