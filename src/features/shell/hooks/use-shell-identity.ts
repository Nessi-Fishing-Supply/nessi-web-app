'use client';

import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { formatMemberName } from '@/features/members/utils/format-name';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { useShop } from '@/features/shops/hooks/use-shops';

export interface ShellIdentity {
  /** Shop name in shop context, otherwise the members-row name; '' until isReady. */
  displayName: string;
  avatarUrl: string | null;
  isShop: boolean;
  /** Stable seed for the Avatar gradient: shop id in shop context, else the user id. */
  colorSeed: string;
  /** mounted && auth resolved && (guest || member row resolved) && (member ctx || shop row resolved). */
  isReady: boolean;
  /** Always the member's own name (popover "Logged in as …"), even in shop context. */
  memberName: string | null;
  /** Active shop name in shop context, otherwise null. */
  shopName: string | null;
}

export function useShellIdentity(): ShellIdentity {
  const mounted = useIsMounted();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const activeContext = useContextStore.use.activeContext();

  const isShopCtx = mounted && isAuthenticated && activeContext.type === 'shop';
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const ctxShopName = activeContext.type === 'shop' ? (activeContext.shopName ?? null) : null;

  const { data: member, isError: memberError } = useMember(user?.id ?? '', !!user);
  const { data: shop, isError: shopError } = useShop(shopId, isShopCtx);

  // TanStack v5 keeps disabled queries in status 'pending' forever, so "resolved"
  // is expressed through data/error, never through isPending/isLoading.
  const memberResolved = !isAuthenticated || member !== undefined || memberError;
  const shopResolved = !isShopCtx || shop !== undefined || shopError;
  const isReady = mounted && !authLoading && memberResolved && shopResolved;

  const memberName = member ? formatMemberName(member.first_name, member.last_name) : null;
  const shopName = isShopCtx ? (shop?.shop_name ?? ctxShopName) : null;

  const displayName = !isReady ? '' : isShopCtx ? (shopName ?? '') : (memberName ?? '');
  const avatarUrl = isShopCtx ? (shop?.avatar_url ?? null) : (member?.avatar_url ?? null);
  const colorSeed = isShopCtx ? shopId : (user?.id ?? '');

  return { displayName, avatarUrl, isShop: isShopCtx, colorSeed, isReady, memberName, shopName };
}
