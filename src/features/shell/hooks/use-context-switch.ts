'use client';

import { useCallback } from 'react';
import { useToast } from '@/components/indicators/toast/context';
import { useAuth } from '@/features/auth/context';
import useContextStore, { type ActiveContext } from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { formatMemberName } from '@/features/members/utils/format-name';

const SWITCH_DESCRIPTION = 'Your context has been switched.';

/**
 * The single writer used by every switch UI (ContextSwitcher, NavGateSheet, popover, account page).
 * Never navigates; query invalidation on context change is SessionEffects' store subscription.
 */
export function useContextSwitch(): {
  activeContext: ActiveContext;
  switchToShop: (shopId: string, shopName?: string | null) => void;
  switchToMember: () => void;
} {
  const { showToast } = useToast();
  const { user } = useAuth();
  const { data: member } = useMember(user?.id ?? '', !!user);
  const activeContext = useContextStore.use.activeContext();

  const switchToShop = useCallback(
    (shopId: string, shopName?: string | null) => {
      const current = useContextStore.getState().activeContext;
      if (current.type === 'shop' && current.shopId === shopId) return;
      useContextStore.getState().switchToShop(shopId, shopName ?? undefined);
      showToast({
        type: 'success',
        message: `Now acting as ${shopName ?? 'your shop'}`,
        description: SWITCH_DESCRIPTION,
      });
    },
    [showToast],
  );

  const switchToMember = useCallback(() => {
    if (useContextStore.getState().activeContext.type === 'member') return;
    useContextStore.getState().switchToMember();
    const name = member ? formatMemberName(member.first_name, member.last_name) : 'your profile';
    showToast({
      type: 'success',
      message: `Now acting as ${name}`,
      description: SWITCH_DESCRIPTION,
    });
  }, [member, showToast]);

  return { activeContext, switchToShop, switchToMember };
}
