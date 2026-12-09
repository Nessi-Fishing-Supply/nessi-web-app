import Link from 'next/link';
import Pill from '@/components/indicators/pill';
import { BUYER_TONE_PILL } from '@/features/orders/utils/buyer-order-status';
import type { HubBuyerOrder } from '@/features/dashboard/utils/derive-hub-stats';
import styles from './hub-buyer-orders.module.scss';
import { formatCount } from '@/features/shared/utils/format';

interface HubBuyerOrdersProps {
  orders: HubBuyerOrder[];
  /** All the member's orders in progress, which may be more than the rows shown. */
  activeCount: number;
}

/**
 * The buyer's orders in progress, each with the words the order page uses (`describeBuyerOrder`):
 * the ones needing the member first, then the ones waiting on someone else.
 */
export default function HubBuyerOrders({ orders, activeCount }: HubBuyerOrdersProps) {
  if (orders.length === 0) {
    return (
      <p className={styles.empty}>
        Nothing on its way.{' '}
        <Link href="/search" className={styles.link}>
          Browse gear
        </Link>
      </p>
    );
  }
  return (
    <div className={styles.wrap}>
      <ul className={styles.list}>
        {orders.map((order) => (
          <li key={order.id}>
            <Link href={`/dashboard/orders?orderId=${order.id}`} className={styles.row}>
              <span className={styles.top}>
                <span className={styles.title}>{order.title}</span>
                <Pill color={BUYER_TONE_PILL[order.tone]}>{order.label}</Pill>
              </span>
              <span className={styles.next}>{order.nextStep}</span>
            </Link>
          </li>
        ))}
      </ul>
      {activeCount > orders.length && (
        <Link href="/dashboard/orders" className={styles.link}>
          All {formatCount(activeCount)} orders in progress
        </Link>
      )}
    </div>
  );
}
