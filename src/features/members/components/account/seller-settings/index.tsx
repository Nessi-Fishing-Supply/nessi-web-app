'use client';

import { useState } from 'react';
import { useToast } from '@/components/indicators/toast/context';
import InlineBanner from '@/components/indicators/inline-banner';
import SettingsSection from '@/components/layout/settings-section';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import ToggleField from '@/components/controls/toggle/toggle-field';
import { useSellerPreconditions, useToggleSeller } from '@/features/members/hooks/use-seller';
import { describeSellerDisable } from '@/features/members/utils/seller-disable';
import type { Member } from '@/features/members/types/member';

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
        message: value ? 'Selling Is On' : 'Selling Is Off',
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
    <SettingsSection id="selling" title="Selling">
      <ToggleField
        id="seller-toggle"
        label="Sell on Your Profile"
        helperText="List gear under your own name. Shops have their own settings."
        checked={isSeller}
        onChange={handleToggle}
        disabled={isToggleDisabled}
        ariaLabel={
          blocked
            ? `Sell on Your Profile. Can’t turn off: ${check.blockedReason}`
            : 'Sell on Your Profile'
        }
      />

      {blocked && check.blockedReason && (
        <InlineBanner
          variant="warning"
          title="Selling can’t be turned off yet"
          description={check.blockedReason}
          action={{ label: 'Go to Sales', href: '/dashboard/sales' }}
          announce="polite"
        />
      )}

      {/* Said before it happens: what turning the switch off would do. */}
      {isSeller && !blocked && preconditions && (
        <InlineBanner
          variant="info"
          title="If You Turn Selling Off"
          description={check.consequences.join(' ')}
          announce="none"
        />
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
        confirmLabel="Turn Off Selling"
        variant="destructive"
      />
    </SettingsSection>
  );
}
