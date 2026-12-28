'use client';

import { formatPriceExact } from '@/features/shared/utils/format';
import { useSellerBalance } from '@/features/orders/hooks/use-seller-balance';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';

import styles from './available-balance.module.scss';

export default function AvailableBalance() {
  const { data, isLoading, isError } = useSellerBalance();

  if (isLoading) {
    return (
      <SkeletonGroup className={styles.card} label="Loading your balance">
        <Skeleton height="thumb-lg" radius="sm" />
      </SkeletonGroup>
    );
  }

  if (isError) {
    return (
      <div className={styles.card}>
        <p className={styles.error}>Couldn’t load your balance</p>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <div className={styles.row}>
        <div>
          <p className={styles.label}>Available for Payout</p>
          <p className={styles.amount}>{formatPriceExact(data?.available ?? 0)}</p>
        </div>
        <div>
          <p className={styles.label}>Processing</p>
          <p className={styles.amountSecondary}>{formatPriceExact(data?.pending ?? 0)}</p>
        </div>
      </div>
    </div>
  );
}
