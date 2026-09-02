'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Button from '@/components/controls/button';
import BottomSheet from '@/components/layout/bottom-sheet';
import { useToast } from '@/components/indicators/toast/context';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { formatMemberName } from '@/features/members/utils/format-name';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import type { NavGateReason } from '@/features/shell/types';
import { useShop } from '@/features/shops/hooks/use-shops';
import styles from './nav-gate-sheet.module.scss';

const GUEST_TITLES = {
  'inbox-guest': 'Sign in to see your messages',
  'saved-guest': 'Sign in to see your saved gear',
  'sell-guest': 'Sign in to sell your gear',
} as const;

type GuestReason = keyof typeof GUEST_TITLES;

function isGuestReason(reason: NavGateReason): reason is GuestReason {
  return reason in GUEST_TITLES;
}

export default function NavGateSheet() {
  const router = useRouter();
  const { showToast } = useToast();
  const { user } = useAuth();
  const gate = useShellStore.use.gate();
  const closeGate = useShellStore.use.closeGate();
  const activeContext = useContextStore.use.activeContext();
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const { data: shop } = useShop(shopId, activeContext.type === 'shop');
  const { data: member } = useMember(user?.id ?? '', !!user);
  // Reaches the native <button> through Button's `ref` prop (step 1 Task 1.15); BottomSheet
  // focuses it on open via `initialFocusRef`.
  const firstButtonRef = useRef<HTMLButtonElement | null>(null);

  // Children stay mounted while the sheet slides out, so keep the last reason for the title.
  const [lastReason, setLastReason] = useState<NavGateReason>('inbox-guest');
  if (gate && gate.reason !== lastReason) setLastReason(gate.reason);
  const reason = gate?.reason ?? lastReason;

  const shopName =
    (activeContext.type === 'shop' ? activeContext.shopName : undefined) ??
    shop?.shop_name ??
    'this shop';

  const title = isGuestReason(reason)
    ? GUEST_TITLES[reason]
    : reason === 'inbox-no-permission'
      ? `Your role can't view messages for ${shopName}`
      : `Your role can't create listings for ${shopName}`;

  const handOffToAuth = (kind: 'login' | 'register') => {
    if (!gate) return;
    const { returnFocusTo, continueWith } = gate;
    closeGate(); // the sheet restores focus to the opener…
    requestAnimationFrame(() => {
      // …then the modal opens with that same opener as its return target.
      const auth = useAuthModalStore.getState();
      if (kind === 'login') auth.openLogin({ returnFocusTo, continueWith });
      else auth.openRegister(undefined, { returnFocusTo, continueWith });
    });
  };

  /**
   * Local implementation of the `useContextSwitch().switchToMember()` contract (spec §3.13):
   * no-op when already a member, otherwise switch and toast "Now acting as {member}". The hook
   * itself ships in SP1 step 6 — see docs/launch-checklist.md, "NavGateSheet context switch".
   * Never navigates; SessionEffects' context subscription handles query invalidation.
   */
  const switchToMember = () => {
    const context = useContextStore.getState();
    if (context.activeContext.type === 'member') return;
    context.switchToMember();
    if (!member) return; // row not cached yet: switch silently rather than toast a placeholder name
    showToast({
      type: 'success',
      message: `Now acting as ${formatMemberName(member.first_name, member.last_name)}`,
      description: 'Your context has been switched.',
    });
  };

  const handleSwitchToMember = () => {
    switchToMember();
    closeGate();
    if (reason === 'inbox-no-permission') router.push('/dashboard/messages');
    else useShellStore.getState().setPendingSell(true);
  };

  return (
    <BottomSheet
      title={title}
      isOpen={gate !== null}
      onClose={closeGate}
      initialFocusRef={firstButtonRef}
    >
      <div className={styles.actions}>
        {isGuestReason(reason) ? (
          <>
            <Button ref={firstButtonRef} fullWidth onClick={() => handOffToAuth('login')}>
              Sign in
            </Button>
            <Button outline fullWidth onClick={() => handOffToAuth('register')}>
              Create an account
            </Button>
            {reason === 'sell-guest' && (
              <Link href="/sell" className={styles.textLink} onClick={closeGate}>
                How selling works
              </Link>
            )}
            <button type="button" className={styles.textLink} onClick={closeGate}>
              Keep browsing
            </button>
          </>
        ) : (
          <>
            <Button ref={firstButtonRef} fullWidth onClick={handleSwitchToMember}>
              Switch to my profile
            </Button>
            <Button outline fullWidth onClick={closeGate}>
              Stay in {shopName}
            </Button>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
