import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import useShellStore from '@/features/shell/stores/shell-store';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { hasAccess } from '@/features/shops/utils/check-permission';

export interface SellEntry {
  /** Runs the Sell decision tree. `opener` becomes the gate sheet's / auth modal's focus-return target. */
  onSell: (opener?: HTMLElement | null) => void;
  /**
   * Auth, member row or shop permissions still resolving — render `aria-busy`. A tap made now is
   * held and decided once they resolve, so a signed-in member is never shown the guest gate.
   */
  busy: boolean;
}

/**
 * One decision tree for the FAB, the lg Sell pill, the hub actions and /sell's SellCta:
 * 1. resolving → hold the tap until resolved (the latest tap wins) · 2. guest → gate('sell-guest', {kind:'sell'}) · 3. shop ctx → wizard or
 * gate('sell-no-permission') · 4. member with is_seller === false → SellerOnboardingModal ·
 * 5. seller → /dashboard/listings/new.
 */
export function useSellEntry(): SellEntry {
  const router = useRouter();
  const mounted = useIsMounted();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const memberQuery = useMember(user?.id ?? '', !!user);
  const activeContext = useContextStore.use.activeContext();
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const { permissions, isPending: permissionsPending } = useShopPermissions(shopId);

  const isShopCtx = mounted && activeContext.type === 'shop';
  // TanStack v5: status === 'pending' until the members row (or null) arrives.
  const memberLoading = memberQuery.isPending;
  const busy =
    !mounted ||
    authLoading ||
    (isAuthenticated && memberLoading) ||
    (isShopCtx && permissionsPending);
  const canCreateListings = hasAccess(permissions, 'listings');
  const isSeller = memberQuery.data?.is_seller;

  const decide = useCallback(
    (opener: HTMLElement | null) => {
      const shell = useShellStore.getState();
      if (!isAuthenticated) {
        shell.openGate('sell-guest', opener, { kind: 'sell' });
        return;
      }
      if (isShopCtx) {
        if (canCreateListings) router.push('/dashboard/listings/new');
        else shell.openGate('sell-no-permission', opener, null);
        return;
      }
      if (isSeller === false) {
        shell.openSellerOnboarding();
        return;
      }
      // POST /api/listings has no is_seller check, so routing straight to the wizard is safe.
      router.push('/dashboard/listings/new');
    },
    [isAuthenticated, isShopCtx, canCreateListings, isSeller, router],
  );

  // The same rule as useMemberAction: "not known yet" is not "guest". A tap while busy waits here
  // and is decided once, when everything it depends on has resolved.
  const pending = useRef<{ opener: HTMLElement | null } | null>(null);
  useEffect(() => {
    if (busy || !pending.current) return;
    const { opener } = pending.current;
    pending.current = null;
    decide(opener);
  }, [busy, decide]);

  const onSell = useCallback(
    (opener?: HTMLElement | null) => {
      if (busy) {
        pending.current = { opener: opener ?? null };
        return;
      }
      decide(opener ?? null);
    },
    [busy, decide],
  );

  return { onSell, busy };
}
