import type { ReactNode } from 'react';
import Panel from '@/components/layout/panel';
import styles from './storefront-closing.module.scss';

interface StorefrontClosingProps {
  shopName: string;
  /** Follow and Message. They are drawn for a light ground, so they sit on the inset card. */
  actions: ReactNode;
}

/**
 * The closing call: follow this shop for new arrivals, or message it. A forest panel with the
 * ask on the green and the two buttons on a lighter inset card.
 *
 * What following does is said as the app does it: a followed shop's new listings appear in
 * Home's "From sellers you follow" row. No email or notification is promised, because none is
 * sent for a new listing.
 */
export default function StorefrontClosing({ shopName, actions }: StorefrontClosingProps) {
  return (
    <section aria-labelledby="shop-closing-heading">
      <Panel tone="forest" className={styles.panel}>
        <div className={styles.ask}>
          <h2 id="shop-closing-heading" className={styles.title}>
            Follow {shopName} for New Arrivals
          </h2>
          <p className={styles.body}>
            New gear from the shops you follow shows up on your Home page. Have a question about
            something listed here? Message the shop before you buy.
          </p>
        </div>
        <div className={styles.card}>{actions}</div>
      </Panel>
    </section>
  );
}
