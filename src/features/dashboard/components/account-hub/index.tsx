'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { UseQueryResult } from '@tanstack/react-query';
import {
  HiOutlineBell,
  HiOutlineCash,
  HiOutlineChatAlt2,
  HiOutlineClipboardList,
  HiOutlineCog,
  HiOutlineCurrencyDollar,
  HiOutlineHeart,
  HiOutlineShieldCheck,
  HiOutlineShoppingBag,
  HiOutlineUserCircle,
  HiOutlineUserGroup,
  HiOutlineUsers,
} from 'react-icons/hi';
import Button from '@/components/controls/button';
import ErrorState from '@/components/indicators/error-state';
import InlineBanner from '@/components/indicators/inline-banner';
import SettingsRow from '@/components/indicators/settings-row';
import { FetchError } from '@/libs/fetch-error';
import { formatPriceExact } from '@/features/shared/utils/format';
import MemberCompleteness from '@/features/members/components/member-completeness';
import StartSellingCta from '@/features/members/components/start-selling-cta';
import CreateShopCta from '@/features/shops/components/create-shop-cta';
import { MAX_MEMBERS_PER_SHOP } from '@/features/shops/constants/limits';
import { RecentlyViewedStrip } from '@/features/recently-viewed';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { useSellEntry } from '@/features/shell/hooks/use-sell-entry';
import { useLogout } from '@/features/shell/hooks/use-logout';
import ShopUpgradePrompt from '@/features/dashboard/components/shop-upgrade-prompt';
import HubHeader from '@/features/dashboard/components/hub-header';
import HubKpiGrid, { type HubKpiTile } from '@/features/dashboard/components/hub-kpi-grid';
import HubQuickActions, {
  type HubQuickAction,
} from '@/features/dashboard/components/hub-quick-actions';
import HubSalesCard from '@/features/dashboard/components/hub-sales-card';
import HubActivity from '@/features/dashboard/components/hub-activity';
import HubSkeleton from '@/features/dashboard/components/hub-skeleton';
import HubBuyerOrders from '@/features/dashboard/components/hub-buyer-orders';
import { useHubSummary, type HubSummary } from '@/features/dashboard/hooks/use-hub-summary';
import { snoozeShopUpgrade, type HubStats } from '@/features/dashboard/utils/derive-hub-stats';
import styles from './account-hub.module.scss';

const SHOP_SALES_NOTE =
  'Shop sales reporting is coming — your personal sales are under your member profile';

function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}

/** Badge number + sr label for a count query; `badgeLoading` keeps the badge slot reserved while it loads. */
function countBadge(query: UseQueryResult<{ count: number }>, noun: string) {
  const count = query.data?.count;
  return {
    badge: count,
    badgeLabel: count ? `${count} ${noun}` : undefined,
    badgeLoading: query.isLoading,
  };
}

/** Per-section retry; a 401 offers the login dialog instead (session expired). */
function errorAction(queries: UseQueryResult<unknown>[]): { label: string; onClick: () => void } {
  const unauthorized = queries.some(
    (q) => q.error instanceof FetchError && (q.error as FetchError).status === 401,
  );
  if (unauthorized) {
    return { label: 'Sign in again', onClick: () => useAuthModalStore.getState().openLogin() };
  }
  return {
    label: 'Retry',
    onClick: () => {
      queries.forEach((q) => {
        if (q.isError) void q.refetch();
      });
    },
  };
}

function memberTiles(s: HubSummary, stats: HubStats): HubKpiTile[] {
  return [
    {
      id: 'active',
      label: 'Active listings',
      value: String(stats.activeListings),
      isLoading: s.listings.isLoading,
    },
    {
      id: 'to-ship',
      label: 'To ship',
      value: String(stats.toShip),
      isLoading: s.sellerOrders.isLoading,
    },
    {
      id: 'held',
      label: 'Held for you',
      value: formatPriceExact(stats.heldCents),
      isLoading: s.sellerOrders.isLoading,
    },
    {
      id: 'sales-month',
      label: 'Sales this month',
      value: String(stats.salesThisMonth),
      trend: stats.salesTrend ?? undefined,
      isLoading: s.sellerOrders.isLoading,
    },
  ];
}

function shopTiles(s: HubSummary, stats: HubStats): HubKpiTile[] {
  const isLoading = s.listings.isLoading;
  return [
    { id: 'active', label: 'Active', value: String(stats.activeListings), isLoading },
    { id: 'drafts', label: 'Drafts', value: String(stats.draftListings), isLoading },
    { id: 'views', label: 'Total views', value: String(stats.totalViews), isLoading },
    { id: 'watchers', label: 'Watchers', value: String(stats.totalWatchers), isLoading },
  ];
}

/** The money line under the selling tiles: where released money is while payouts are not set up. */
function sellerMoneyNote(stats: HubStats): string | undefined {
  if (!stats.releasedAwaitingPayouts) return undefined;
  return `${formatPriceExact(stats.releasedCents)} released from the hold waits with Nessi until payouts are set up.`;
}

function buyingActions(s: HubSummary, stats: HubStats): HubQuickAction[] {
  return [
    {
      id: 'orders',
      icon: <HiOutlineClipboardList />,
      label: 'Orders',
      href: '/dashboard/orders',
      badge: stats.buyerActiveOrders,
      badgeLabel: stats.buyerActiveOrders ? `${stats.buyerActiveOrders} active` : undefined,
      subtitle: stats.awaitingConfirmation
        ? `${stats.awaitingConfirmation} awaiting your confirmation`
        : undefined,
    },
    {
      id: 'messages',
      icon: <HiOutlineChatAlt2 />,
      label: 'Messages',
      href: '/dashboard/messages',
      ...countBadge(s.unreadMessages, 'unread'),
    },
    {
      id: 'saved',
      icon: <HiOutlineHeart />,
      label: 'Saved',
      href: '/dashboard/watchlist',
      subtitle: s.watchlist.data ? plural(s.watchlist.data.length, 'item') : undefined,
    },
    {
      id: 'following',
      icon: <HiOutlineUsers />,
      label: 'Following',
      href: '/dashboard/following',
      subtitle: s.following.data ? plural(s.following.data.length, 'seller') : undefined,
    },
    {
      id: 'notifications',
      icon: <HiOutlineBell />,
      label: 'Notifications',
      href: '/dashboard/notifications',
      ...countBadge(s.unreadNotifications, 'unread'),
    },
    {
      id: 'account',
      icon: <HiOutlineUserCircle />,
      label: 'Account settings',
      href: '/dashboard/account',
    },
  ];
}

function sellingActions(stats: HubStats): HubQuickAction[] {
  return [
    {
      id: 'sales',
      icon: <HiOutlineCurrencyDollar />,
      label: 'Sales',
      href: '/dashboard/sales',
      badge: stats.toShip,
      badgeLabel: stats.toShip ? `${stats.toShip} to ship` : undefined,
    },
    {
      id: 'listings',
      icon: <HiOutlineShoppingBag />,
      label: 'Listings',
      href: '/dashboard/listings',
      badge: stats.draftListings,
      badgeLabel: stats.draftListings ? plural(stats.draftListings, 'draft') : undefined,
    },
    {
      // Payouts works without a payout account: it shows where every sale's money is.
      id: 'payouts',
      icon: <HiOutlineCash />,
      label: 'Payouts',
      href: '/dashboard/payouts',
      subtitle: stats.heldCents > 0 ? `${formatPriceExact(stats.heldCents)} held` : undefined,
    },
  ];
}

function shopActions(s: HubSummary, stats: HubStats): HubQuickAction[] {
  const actions: HubQuickAction[] = [];
  if (s.can('messaging')) {
    actions.push({
      id: 'messages',
      icon: <HiOutlineChatAlt2 />,
      label: 'Messages',
      href: '/dashboard/messages',
      ...countBadge(s.unreadMessages, 'unread'),
    });
  }
  actions.push({
    id: 'notifications',
    icon: <HiOutlineBell />,
    label: 'Notifications',
    href: '/dashboard/notifications',
    ...countBadge(s.unreadNotifications, 'unread'),
  });
  if (s.can('listings')) {
    actions.push({
      id: 'listings',
      icon: <HiOutlineShoppingBag />,
      label: 'Listings',
      href: '/dashboard/listings',
      badge: stats.draftListings,
      badgeLabel: stats.draftListings ? plural(stats.draftListings, 'draft') : undefined,
    });
  }
  if (s.can('members')) {
    const pending = s.invites.data?.filter((i) => i.status === 'pending').length ?? 0;
    actions.push({
      id: 'roles',
      icon: <HiOutlineShieldCheck />,
      label: 'Roles & permissions',
      href: '/dashboard/shop/roles',
      badge: pending,
      badgeLabel: pending ? `${pending} pending invites` : undefined,
    });
  }
  if (s.can('shop_settings')) {
    actions.push({
      id: 'shop-settings',
      icon: <HiOutlineCog />,
      label: 'Shop settings',
      href: '/dashboard/shop/settings',
    });
  }
  if (s.can('members')) {
    const subtitle =
      s.ownershipTransfer.data?.status === 'pending'
        ? 'Ownership transfer pending'
        : s.shopMembers.data
          ? `${s.shopMembers.data.length} of ${MAX_MEMBERS_PER_SHOP} members`
          : undefined;
    actions.push({
      id: 'team',
      icon: <HiOutlineUserGroup />,
      label: 'Team',
      href: '/dashboard/shop/settings',
      subtitle,
    });
  }
  return actions;
}

export default function AccountHub() {
  const summary = useHubSummary();
  const router = useRouter();
  const openContextSheet = useShellStore.use.openContextSheet();
  const openSellerOnboarding = useShellStore.use.openSellerOnboarding();
  const { onSell, busy: sellBusy } = useSellEntry();
  const logout = useLogout();
  const [upgradeDismissed, setUpgradeDismissed] = useState(false);

  const {
    mounted,
    authLoading,
    isShopCtx,
    isMemberCtx,
    permsReady,
    isSeller,
    hasShops,
    member,
    stats,
  } = summary;

  if (!mounted || authLoading || (isShopCtx && !permsReady)) {
    return (
      <div className={styles.root}>
        <HubSkeleton />
      </div>
    );
  }

  const sellerQueries = [summary.listings, summary.sellerOrders];
  const sellerError = sellerQueries.some((q) => q.isError);
  const sellerEmpty = isSeller && summary.listings.isSuccess && stats.activeListings === 0;
  const showKpis = isShopCtx ? summary.can('listings') : isSeller;

  const sellingSection = isMemberCtx && isSeller && (
    <section className={styles.section} aria-labelledby="hub-selling-title">
      <h2 id="hub-selling-title" className={styles.sectionTitle}>
        Your selling
      </h2>
      {sellerError ? (
        <ErrorState
          variant="banner"
          message="Couldn't load your selling stats"
          action={errorAction(sellerQueries)}
        />
      ) : (
        <HubKpiGrid tiles={memberTiles(summary, stats)} note={sellerMoneyNote(stats)} />
      )}
      {sellerEmpty && (
        <div className={styles.emptySeller}>
          <p className={styles.emptyText}>Your gear is waiting for its first listing.</p>
          <Button variant="primary" loading={sellBusy} onClick={() => onSell()}>
            Create your first listing
          </Button>
        </div>
      )}
      {stats.nonEmptyWeeks >= 2 && (
        <HubSalesCard
          weeklyOrders={stats.weeklyOrders}
          ordersLast8Weeks={stats.ordersLast8Weeks}
          ordersThisWeek={stats.ordersThisWeek}
        />
      )}
      <HubQuickActions actions={sellingActions(stats)} />
    </section>
  );

  const buyingSection = isMemberCtx && (
    <section className={styles.section} aria-labelledby="hub-buying-title">
      <h2 id="hub-buying-title" className={styles.sectionTitle}>
        Your buying
      </h2>
      {summary.orders.isError ? (
        <ErrorState
          variant="banner"
          message="Couldn't load your orders"
          action={errorAction([summary.orders])}
        />
      ) : (
        !summary.orders.isLoading && (
          <HubBuyerOrders orders={stats.buyerNextUp} activeCount={stats.buyerActiveOrders} />
        )
      )}
      <HubQuickActions actions={buyingActions(summary, stats)} />
    </section>
  );

  return (
    <div className={styles.root}>
      <HubHeader summary={summary} onSwitch={openContextSheet} />

      {isMemberCtx && member && (
        <>
          {!member.onboarding_completed_at && (
            <InlineBanner
              variant="info"
              announce="none"
              title="Finish setting up your profile"
              description="Add your fishing identity so buyers and sellers know who they're dealing with."
              action={{ label: 'Continue setup', onClick: () => router.push('/onboarding') }}
            />
          )}
          <MemberCompleteness member={member} />
        </>
      )}

      <div className={styles.columns}>
        <div className={styles.main}>
          {/* A seller sees their selling first and their buying beneath; a member who has never
              sold sees only their buying, with one calm invitation in the side column. */}
          {sellingSection}
          {buyingSection}

          {isShopCtx && (
            <>
              <section className={styles.section} aria-labelledby="hub-kpis-title">
                <h2 id="hub-kpis-title" className={styles.sectionTitle}>
                  Shop performance
                </h2>
                {sellerError ? (
                  <ErrorState
                    variant="banner"
                    message="Couldn't load your selling stats"
                    action={errorAction(sellerQueries)}
                  />
                ) : (
                  <HubKpiGrid
                    tiles={showKpis ? shopTiles(summary, stats) : []}
                    note={SHOP_SALES_NOTE}
                  />
                )}
              </section>
              <section className={styles.section} aria-labelledby="hub-actions-title">
                <h2 id="hub-actions-title" className={styles.sectionTitle}>
                  Quick actions
                </h2>
                <HubQuickActions actions={shopActions(summary, stats)} />
              </section>
            </>
          )}
        </div>

        <div className={styles.aside}>
          <HubActivity
            notifications={summary.notifications.data?.notifications ?? []}
            isLoading={summary.notifications.isLoading}
            isError={summary.notifications.isError}
            onRetry={() => void summary.notifications.refetch()}
          />

          {isMemberCtx && !isSeller && (
            <section aria-label="Start selling">
              <StartSellingCta onStartSelling={openSellerOnboarding} />
            </section>
          )}

          {isMemberCtx && isSeller && (
            <section className={styles.section} aria-label="Grow">
              {summary.showShopUpgrade && !upgradeDismissed ? (
                <ShopUpgradePrompt
                  listingCount={stats.activeListings}
                  totalSales={stats.salesCount}
                  onUpgrade={() => router.push('/dashboard/shop/create')}
                  onDismiss={() => {
                    snoozeShopUpgrade();
                    setUpgradeDismissed(true);
                  }}
                />
              ) : (
                !hasShops && <CreateShopCta />
              )}
            </section>
          )}
        </div>
      </div>

      {isMemberCtx && <RecentlyViewedStrip />}

      <SettingsRow
        type="nav"
        label="Sign out"
        onClick={() => void logout()}
        className={styles.logoutRow}
      />
    </div>
  );
}
