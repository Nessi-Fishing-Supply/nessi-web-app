import type { ReactNode } from 'react';
import { formatPriceExact } from '@/features/shared/utils/format';
import styles from './order-summary.module.scss';

interface OrderSummaryProps {
  itemCount: number;
  subtotalCents: number;
  /** `null` before the server has priced shipping (the address step). */
  shippingCents: number | null;
  /** Every line is collected in person: the shipping row says so instead of "Free". */
  pickupOnly?: boolean;
  /** The primary action, rendered under the totals at lg. */
  action?: ReactNode;
  /** One line under the action. */
  note?: ReactNode;
}

/**
 * The checkout's totals card — the cart's order summary, carried through every step so the number
 * the shopper agreed to is always in view. At lg it also holds the step's primary action; below lg
 * that action lives in the flow's bottom bar instead.
 */
export default function OrderSummary({
  itemCount,
  subtotalCents,
  shippingCents,
  pickupOnly = false,
  action,
  note,
}: OrderSummaryProps) {
  const total = shippingCents === null ? null : subtotalCents + shippingCents;

  return (
    <section className={styles.summary} aria-labelledby="checkout-summary-heading">
      <h2 id="checkout-summary-heading" className={styles.heading}>
        Order summary
      </h2>

      <dl className={styles.rows}>
        <div className={styles.row}>
          <dt>Items ({itemCount})</dt>
          <dd>{formatPriceExact(subtotalCents)}</dd>
        </div>
        <div className={styles.row}>
          <dt>Shipping</dt>
          <dd className={shippingCents === 0 ? styles.free : undefined}>
            {pickupOnly && (shippingCents ?? 0) === 0
              ? 'Local pickup'
              : shippingCents === null
                ? 'Calculated at review'
                : shippingCents === 0
                  ? 'Free'
                  : formatPriceExact(shippingCents)}
          </dd>
        </div>
        <div className={styles.row}>
          <dt>Buyer fees</dt>
          <dd className={styles.free}>None</dd>
        </div>
        <div className={`${styles.row} ${styles.total}`}>
          <dt>Total</dt>
          <dd>{total === null ? '—' : formatPriceExact(total)}</dd>
        </div>
      </dl>

      {action && <div className={styles.action}>{action}</div>}
      {note && <p className={styles.note}>{note}</p>}
    </section>
  );
}
