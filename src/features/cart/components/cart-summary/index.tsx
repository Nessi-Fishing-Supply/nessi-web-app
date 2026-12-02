'use client';

import BuyerProtection from '@/components/indicators/buyer-protection';
import CheckoutButton from '@/features/cart/components/checkout-button';
import { shippingLabel } from '@/features/cart/utils/shipping-label';
import type { CartTotals } from '@/features/cart/utils/cart-totals';
import { formatPriceExact } from '@/features/shared/utils/format';

import styles from './cart-summary.module.scss';

interface CartSummaryProps {
  /** Units in the cart, not lines: three of one lure is three items. */
  itemCount: number;
  totals: CartTotals;
  isAuthenticated: boolean;
  /** Why checkout is unavailable, shown beside the button. */
  blockedReason?: string | null;
  /** Said under an available Checkout button, e.g. which lines will stay in the cart. */
  checkoutNote?: string | null;
  onClearCart: () => void;
  isClearing?: boolean;
}

export default function CartSummary({
  itemCount,
  totals,
  isAuthenticated,
  blockedReason = null,
  checkoutNote = null,
  onClearCart,
  isClearing = false,
}: CartSummaryProps) {
  /* "Order total" only when it is the whole truth. With a rate still to come it is what is known
     so far, and the line under it says what is missing. */
  const totalLabel = totals.hasUnknownShipping ? 'Total so far' : 'Order total';

  return (
    <div className={styles.summary}>
      <h2 className={styles.heading}>Order summary</h2>

      <dl className={styles.lineItems}>
        <div className={styles.lineRow}>
          <dt className={styles.lineLabel}>Items ({itemCount})</dt>
          <dd className={styles.lineValue}>{formatPriceExact(totals.itemsCents)}</dd>
        </div>

        <div className={styles.lineRow}>
          <dt className={styles.lineLabel}>Shipping</dt>
          <dd
            className={
              totals.shippingState === 'unknown' || totals.shippingState === 'partial'
                ? styles.lineValueMuted
                : styles.lineValue
            }
          >
            {shippingLabel(totals.shippingState, totals.shippingCents)}
          </dd>
        </div>

        <div className={`${styles.lineRow} ${styles.totalRow}`}>
          <dt className={styles.totalLabel}>{totalLabel}</dt>
          <dd className={styles.totalValue}>{formatPriceExact(totals.totalCents)}</dd>
        </div>
      </dl>

      <div className={styles.actions}>
        <CheckoutButton
          isAuthenticated={isAuthenticated}
          blockedReason={blockedReason}
          note={checkoutNote}
          fullWidth
          reasonId="cart-summary-checkout-reason"
        />
        <BuyerProtection variant="compact" />
        <p className={styles.disclaimer}>
          Items in your cart are not reserved and may sell before checkout.
        </p>

        <button
          type="button"
          className={styles.clearButton}
          onClick={onClearCart}
          disabled={isClearing}
        >
          {isClearing ? 'Clearing…' : 'Clear cart'}
        </button>
      </div>
    </div>
  );
}
