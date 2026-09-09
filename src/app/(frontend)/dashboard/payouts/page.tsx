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
        {/* No "Connect" button, because there is nothing to connect to yet: `src/app/api/stripe/`
            has `balance` and `payouts` and no onboarding route, so a seller who followed that
            instruction would find no way to follow it. Telling someone to do something impossible
            is worse than telling them it is not ready. Tracked in docs/launch-checklist.md. */}
        <div className={styles.onboardingCard}>
          <h2 className={styles.onboardingTitle}>Payouts are not open yet</h2>
          <p className={styles.onboardingText}>
            When they are, this is where they will run. Nessi pays out through Stripe, so money from
            a sale goes from the buyer to your bank without passing through us — you will connect an
            account once, and it takes a few minutes.
          </p>
          <p className={styles.onboardingText}>
            Selling still works in the meantime. A completed sale is held against your account and
            will be paid out once this is switched on.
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
