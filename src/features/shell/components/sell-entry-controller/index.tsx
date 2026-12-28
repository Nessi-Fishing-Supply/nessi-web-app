'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/context';
import SellerOnboardingModal from '@/features/members/components/seller-onboarding-modal';
import NavGateSheet from '@/features/shell/components/nav-gate-sheet';
import { useSellEntry } from '@/features/shell/hooks/use-sell-entry';
import useShellStore from '@/features/shell/stores/shell-store';

/**
 * Shell-level owner of the NavGateSheet and the one SellerOnboardingModal shared by the FAB,
 * the lg Sell pill, the hub and SellCta. Also consumes `pendingSell` (set by AuthModals after a
 * `{kind:'sell'}` continuation) once member/permissions have resolved.
 */
export default function SellEntryController() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const sellerOnboardingOpen = useShellStore.use.sellerOnboardingOpen();
  const closeSellerOnboarding = useShellStore.use.closeSellerOnboarding();
  const pendingSell = useShellStore.use.pendingSell();
  const { onSell, busy } = useSellEntry();

  useEffect(() => {
    // `busy` already encodes !mounted, authLoading, memberLoading and shop permissions pending.
    if (!pendingSell || !isAuthenticated || busy) return;
    useShellStore.getState().setPendingSell(false); // Zustand action, not React setState
    onSell(null);
  }, [pendingSell, isAuthenticated, busy, onSell]);

  return (
    <>
      <NavGateSheet />
      {user ? (
        <SellerOnboardingModal
          isOpen={sellerOnboardingOpen}
          onClose={closeSellerOnboarding}
          userId={user.id}
          onComplete={(path) => {
            closeSellerOnboarding();
            router.push(path === 'shop' ? '/dashboard/shop/create' : '/dashboard/listings/new');
          }}
        />
      ) : null}
    </>
  );
}
