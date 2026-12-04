'use client';

import React from 'react';
import Button from '@/components/controls/button';
import { useAuth } from '@/features/auth/context';
import { useSellEntry } from '@/features/shell/hooks/use-sell-entry';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';

/** Client CTA for the Server Component /sell page: same decision tree as the FAB. */
export default function SellCta() {
  const { isAuthenticated } = useAuth();
  const { onSell, busy } = useSellEntry();

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (busy) return; // Button already swallows clicks while loading; this guards a direct call
    if (!isAuthenticated) {
      // The marketing page has already made the pitch: straight to registration, then continue
      // into the sell flow without a second tap. `event.currentTarget` is the native <button>
      // (Button forwards the click event), so focus returns to it when the modal closes.
      useAuthModalStore.getState().openRegister(undefined, {
        returnFocusTo: event.currentTarget,
        continueWith: { kind: 'sell' },
      });
      return;
    }
    onSell(event.currentTarget);
  };

  return (
    <Button variant="primary" loading={busy} onClick={handleClick} data-preload-dialog="auth sell">
      Get started
    </Button>
  );
}
