'use client';

import { useAuth } from '@/features/auth/context';
import { useMember } from '@/features/members/hooks/use-member';
import PendingBalance from '@/features/orders/components/pending-balance';
import AvailableBalance from '@/features/orders/components/available-balance';
import PayoutHistory from '@/features/orders/components/payout-history';
import styles from './payouts-page.module.scss';

export default function PayoutsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const userId = user?.id ?? '';
  const { data: member, isLoading: memberLoading } = useMember(userId, !!userId);

  const isLoading = authLoading || memberLoading;
  const isConnected = !!member?.is_stripe_connected;

  if (isLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.heading}>Payouts</h1>
        <p className={styles.loading}>Loading...</p>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className={styles.page}>
        <h1 className={styles.heading}>Payouts</h1>
        <div className={styles.onboardingCard}>
          <h2 className={styles.onboardingTitle}>Connect a bank account</h2>
          <p className={styles.onboardingText}>
            Nessi pays out through Stripe, so the money from a sale goes from the buyer to your bank
            without passing through us. It takes a few minutes and only has to be done once.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Payouts</h1>

      <div className={styles.balanceRow}>
        <PendingBalance />
        <AvailableBalance />
      </div>

      <PayoutHistory />
    </div>
  );
}
