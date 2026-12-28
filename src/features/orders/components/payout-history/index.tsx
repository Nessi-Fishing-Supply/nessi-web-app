'use client';

import IntentLink from '@/components/navigation/intent-link';
import { formatPriceExact } from '@/features/shared/utils/format';
import { usePayoutHistory } from '@/features/orders/hooks/use-payout-history';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import styles from './payout-history.module.scss';
import { formatDate } from '@/features/shared/utils/dates';

export default function PayoutHistory() {
  const { data, isLoading } = usePayoutHistory();
  const transfers = data?.transfers ?? [];

  if (isLoading) {
    return (
      <div className={styles.container}>
        <h2 className={styles.heading}>Payout History</h2>
        <SkeletonGroup className={styles.skeletonList} label="Loading your payout history">
          <Skeleton height="thumb-sm" radius="sm" />
          <Skeleton height="thumb-sm" radius="sm" />
          <Skeleton height="thumb-sm" radius="sm" />
        </SkeletonGroup>
      </div>
    );
  }

  if (transfers.length === 0) {
    return (
      <div className={styles.container}>
        <h2 className={styles.heading}>Payout History</h2>
        <p className={styles.empty}>No Payouts Yet</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <h2 className={styles.heading}>Payout History</h2>
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <caption className="sr-only">
            Payout history showing date, order, amount, fee, and net received
          </caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Order</th>
              <th scope="col" className={styles.alignRight}>
                Amount
              </th>
              <th scope="col" className={styles.alignRight}>
                Fee
              </th>
              <th scope="col" className={styles.alignRight}>
                Net Received
              </th>
            </tr>
          </thead>
          <tbody>
            {transfers.map((t) => (
              <tr key={t.id}>
                <td>{formatDate(t.createdAt)}</td>
                <td>
                  {t.orderId ? (
                    // A payout is for a sale: it opens in the seller's Sales, where every other
                    // link to a sale goes. (`/dashboard/orders/<id>` is not a route.)
                    <IntentLink
                      href={`/dashboard/sales?orderId=${encodeURIComponent(t.orderId)}`}
                      className={styles.orderLink}
                    >
                      View Order
                    </IntentLink>
                  ) : (
                    <span className={styles.noOrder}>—</span>
                  )}
                </td>
                <td className={styles.alignRight}>{formatPriceExact(t.amount)}</td>
                <td className={`${styles.alignRight} ${styles.feeCell}`}>
                  {t.nessiFeeCents > 0 ? `-${formatPriceExact(t.nessiFeeCents)}` : '—'}
                </td>
                <td className={`${styles.alignRight} ${styles.netCell}`}>
                  {formatPriceExact(t.netAmount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
