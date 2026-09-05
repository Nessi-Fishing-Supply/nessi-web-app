'use client';

import { formatPriceExact } from '@/features/shared/utils/format';
import { useSellerOrders } from '@/features/orders/hooks/use-seller-orders';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';

import styles from './pending-balance.module.scss';

export default function PendingBalance() {
  const { data: orders = [], isLoading } = useSellerOrders();

  const heldOrders = orders.filter((o) => o.escrow_status === 'held');
  const pendingTotal = heldOrders.reduce((sum, o) => sum + (o.amount_cents - o.nessi_fee_cents), 0);

  if (isLoading) {
    return (
      <SkeletonGroup className={styles.card} label="Loading pending escrow">
        <Skeleton height={80} radius="sm" />
      </SkeletonGroup>
    );
  }

  return (
    <div className={styles.card}>
      <p className={styles.label}>Pending Escrow</p>
      <p className={styles.amount}>{formatPriceExact(pendingTotal)}</p>
      <p className={styles.detail}>
        {heldOrders.length === 0
          ? 'No pending funds'
          : `${heldOrders.length} order${heldOrders.length !== 1 ? 's' : ''} in escrow`}
      </p>
    </div>
  );
}
