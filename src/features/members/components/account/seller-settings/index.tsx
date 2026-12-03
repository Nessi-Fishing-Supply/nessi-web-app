'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/components/indicators/toast/context';
import CollapsibleCard from '@/components/layout/collapsible-card';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import Toggle from '@/components/controls/toggle';
import { useSellerPreconditions, useToggleSeller } from '@/features/members/hooks/use-seller';
import { describeSellerDisable } from '@/features/members/utils/seller-disable';
import type { Member } from '@/features/members/types/member';

import styles from './seller-settings.module.scss';

interface SellerSettingsProps {
  member: Member;
}

/**
 * Turning profile selling on or off. Off is checked first (`describeSellerDisable`): a sale in
 * progress blocks it with the reason and a link to Sales; active listings are archived, so the
 * seller is told so and asked to confirm. Nothing changes in one tap without saying what.
 */
export default function SellerSettings({ member }: SellerSettingsProps) {
  const { showToast } = useToast();
  const isSeller = member.is_seller ?? false;
  const { data: preconditions, isLoading: checking } = useSellerPreconditions(isSeller);
  const toggleSeller = useToggleSeller();
  const [confirmOff, setConfirmOff] = useState(false);

  const check = describeSellerDisable({
    activeListingsCount: preconditions?.activeListingsCount ?? 0,
    activeOrdersCount: preconditions?.activeOrdersCount ?? 0,
  });
  const blocked = isSeller && !!preconditions && !check.canDisable;
  // Until the check is back, turning off is not offered: it could be blocked.
  const isToggleDisabled = toggleSeller.isPending || blocked || (isSeller && checking);

  const save = async (value: boolean) => {
    try {
      await toggleSeller.mutateAsync(value);
      showToast({
        message: value ? 'Selling is on' : 'Selling is off',
        description: value
          ? 'You can list your gear now.'
          : 'You can turn it back on anytime from here.',
        type: 'success',
        duration: 2000,
      });
    } catch (error) {
      showToast({
        message: 'Couldn’t change your selling setting',
        description: error instanceof Error ? error.message : 'Try again.',
        type: 'error',
      });
    }
  };

  const handleToggle = (value: boolean) => {
    if (!value && check.needsConfirmation) {
      setConfirmOff(true);
      return;
    }
    void save(value);
  };

  return (
    <CollapsibleCard title="Seller settings">
      <div className={styles.item}>
        <div className={styles.label}>
          <span className={styles.labelText}>Sell on your profile</span>
          <span className={styles.description}>
            List gear under your own name. Shops have their own settings.
          </span>
        </div>
        <Toggle
          id="seller-toggle"
          checked={isSeller}
          onChange={handleToggle}
          disabled={isToggleDisabled}
          ariaLabel={
            blocked
              ? `Sell on your profile. Can’t turn off: ${check.blockedReason}`
              : 'Sell on your profile'
          }
        />
      </div>

      {blocked && (
        <div className={styles.preconditionMessage} role="status" aria-live="polite">
          <p>{check.blockedReason}</p>
          <p>
            <Link href="/dashboard/sales" className={styles.link}>
              Go to Sales
            </Link>
          </p>
        </div>
      )}

      {isSeller && !blocked && preconditions && (
        <p className={styles.warning}>{check.consequences.join(' ')}</p>
      )}

      <ConfirmationDialog
        isOpen={confirmOff}
        onClose={() => setConfirmOff(false)}
        onConfirm={() => {
          setConfirmOff(false);
          void save(false);
        }}
        title="Turn off selling?"
        message={check.consequences.join(' ')}
        confirmLabel="Turn off selling"
        variant="destructive"
      />
    </CollapsibleCard>
  );
}
