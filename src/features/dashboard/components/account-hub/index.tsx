'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { countLabel, formatCount } from '@/features/shared/utils/format';
import type { UseQueryResult } from '@tanstack/react-query';
import { HUB_ACTIVITY_LIMIT } from '@/features/dashboard/constants';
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
import { describeSellerWork } from '@/features/orders/utils/seller-order-status';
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

function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
  return countLabel(n, singular, pluralForm);
}

/** Badge number + sr label for a count from the summary (`null`: not this role's to see). */
function countBadge(count: number | null | undefined, noun: string) {
  return {
    badge: count ?? undefined,
    badgeLabel: count ? `${formatCount(count)} ${noun}` : undefined,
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
    label: 'Try again',
    onClick: () => {
      queries.forEach((q) => {
        if (q.isError) void q.refetch();
      });
    },
  };
}

function memberTiles(stats: HubStats): HubKpiTile[] {
  return [
    { id: 'active', label: 'Active listings', value: formatCount(stats.activeListings) },
    toDoTile(stats),
    { id: 'held', label: 'Held for you', value: formatPriceExact(stats.heldCents) },
    {
      id: 'sales-month',
      label: 'Sales this month',
      value: formatCount(stats.salesThisMonth),
      trend: stats.salesTrend ?? undefined,
    },
  ];
}

/** "To ship", "To hand over", or both: what the seller's paid sales wait on, by method. */
function toDoTile(stats: HubStats): HubKpiTile {
  const label =
    stats.toHandOver > 0 && stats.toShip === 0
      ? 'To hand over'
      : stats.toHandOver > 0
        ? 'To ship or hand over'
        : 'To ship';
  return {
    id: 'to-ship',
    label,
    value: formatCount(stats.toShip + stats.toHandOver),
  };
}

/** The Sales action's badge: the paid sales waiting on the seller, said by method. */
function salesBadge(stats: HubStats) {
  const waiting = stats.toShip + stats.toHandOver;
  return {
    badge: waiting,
    badgeLabel: waiting
      ? describeSellerWork({ toShip: stats.toShip, toHandOver: stats.toHandOver, withBuyer: 0 })
      : undefined,
  };
}

/** The shop's sales, from the same order functions as the member's: to do, in progress, money. */
function shopSalesTiles(stats: HubStats): HubKpiTile[] {
  return [
    toDoTile(stats),
    { id: 'in-progress', label: 'In progress', value: formatCount(stats.withBuyer) },
    { id: 'held', label: 'Held', value: formatPriceExact(stats.heldCents) },
    { id: 'released', label: 'Released', value: formatPriceExact(stats.releasedCents) },
  ];
}

function shopTiles(stats: HubStats): HubKpiTile[] {
  return [
    { id: 'active', label: 'Active', value: formatCount(stats.activeListings) },
    { id: 'drafts', label: 'Drafts', value: formatCount(stats.draftListings) },
    { id: 'views', label: 'Total views', value: formatCount(stats.totalViews) },
    { id: 'watchers', label: 'Watchers', value: formatCount(stats.totalWatchers) },
  ];
}

/** The money line under the selling tiles: where released money is while payouts are not set up. */
function sellerMoneyNote(stats: HubStats): string | undefined {
  if (!stats.releasedAwaitingPayouts) return undefined;
  return `${formatPriceExact(stats.releasedCents)} released from the hold waits with Nessi until payouts are set up.`;
}

function buyingActions(s: HubSummary, stats: HubStats): HubQuickAction[] {
  const counts = s.summary.data?.counts;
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
      ...countBadge(counts?.unreadMessages, 'unread'),
    },
    {
      id: 'saved',
      icon: <HiOutlineHeart />,
      label: 'Saved',
      href: '/dashboard/watchlist',
      subtitle: counts?.saved != null ? plural(counts.saved, 'item') : undefined,
    },
    {
      id: 'following',
      icon: <HiOutlineUsers />,
      label: 'Following',
      href: '/dashboard/following',
      subtitle: counts?.following != null ? plural(counts.following, 'seller') : undefined,
    },
    {
      id: 'notifications',
      icon: <HiOutlineBell />,
      label: 'Notifications',
      href: '/dashboard/notifications',
      ...countBadge(counts?.unreadNotifications, 'unread'),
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
      ...salesBadge(stats),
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
  const counts = s.summary.data?.counts;
  const actions: HubQuickAction[] = [];
  if (s.can('messaging')) {
    actions.push({
      id: 'messages',
      icon: <HiOutlineChatAlt2 />,
      label: 'Messages',
      href: '/dashboard/messages',
      ...countBadge(counts?.unreadMessages, 'unread'),
    });
  }
  actions.push({
    id: 'notifications',
    icon: <HiOutlineBell />,
    label: 'Notifications',
    href: '/dashboard/notifications',
    ...countBadge(counts?.unreadNotifications, 'unread'),
  });
  if (s.can('orders')) {
    actions.push({
      id: 'sales',
      icon: <HiOutlineCurrencyDollar />,
      label: 'Sales',
      href: '/dashboard/sales',
      ...salesBadge(stats),
    });
    actions.push({
      id: 'payouts',
      icon: <HiOutlineCash />,
      label: 'Payouts',
      href: '/dashboard/payouts',
      subtitle: stats.heldCents > 0 ? `${formatPriceExact(stats.heldCents)} held` : undefined,
    });
  }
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
    const pending = counts?.pendingInvites ?? 0;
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

/** How many quick actions a shop role will see, so the skeleton reserves the same rows. */
function shopActionCount(s: HubSummary): number {
  if (!s.permsReady) return 4;
  return (
    1 +
    (s.can('messaging') ? 1 : 0) +
    (s.can('orders') ? 2 : 0) +
    (s.can('listings') ? 1 : 0) +
    (s.can('members') ? 2 : 0) +
    (s.can('shop_settings') ? 1 : 0)
  );
}

interface AccountHubProps {
  /**
   * The server's reading of the context cookie: `'member'` lets the member's hub render in the
   * server HTML (from the summary the page prefetched) instead of after mount.
   */
  serverContext?: 'member';
}

export default function AccountHub({ serverContext }: AccountHubProps = {}) {
  const summary = useHubSummary(serverContext);
  const router = useRouter();
  const openContextSheet = useShellStore.use.openContextSheet();
  const openSellerOnboarding = useShellStore.use.openSellerOnboarding();
  const { onSell, busy: sellBusy } = useSellEntry();
  const logout = useLogout();
  const [upgradeDismissed, setUpgradeDismissed] = useState(false);

  const { authLoading, isShopCtx, isMemberCtx, permsReady, isSeller, hasShops, member, stats } =
    summary;

  if (authLoading || summary.layoutPending) {
    return (
      <div className={styles.root}>
        <HubSkeleton
          variant={isShopCtx ? 'shop' : isSeller ? 'seller' : 'buyer'}
          shopActions={shopActionCount(summary)}
          shopSales={permsReady && summary.can('orders')}
        />
      </div>
    );
  }

  const summaryQueries: UseQueryResult<unknown>[] = [summary.summary];
  const summaryError = summary.summary.isError;
  const sellerEmpty = isSeller && !summaryError && stats.activeListings === 0;
  const showKpis = isShopCtx ? summary.can('listings') : isSeller;
  const activity = summary.summary.data?.activity ?? [];

  const sellingSection = isMemberCtx && isSeller && (
    <section className={styles.section} aria-labelledby="hub-selling-title">
      <h2 id="hub-selling-title" className={styles.sectionTitle}>
        Your selling
      </h2>
      {summaryError ? (
        <ErrorState
          variant="banner"
          message="Couldn’t load your selling stats"
          action={errorAction(summaryQueries)}
        />
      ) : (
        <HubKpiGrid tiles={memberTiles(stats)} note={sellerMoneyNote(stats)} />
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
      {summaryError ? (
        <ErrorState
          variant="banner"
          message="Couldn’t load your orders"
          action={errorAction(summaryQueries)}
        />
      ) : (
        <HubBuyerOrders orders={stats.buyerNextUp} activeCount={stats.buyerActiveOrders} />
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
          {/* Whichever half has more waiting on the member comes first (orders to ship and offers
              to answer, against orders to confirm and counters to answer); a tie goes to selling
              for a seller. A member who has never sold sees only their buying, with one calm
              invitation in the side column. */}
          {summary.sectionOrder.first === 'buying' ? (
            <>
              {buyingSection}
              {sellingSection}
            </>
          ) : (
            <>
              {sellingSection}
              {buyingSection}
            </>
          )}

          {isShopCtx && (
            <>
              <section className={styles.section} aria-labelledby="hub-kpis-title">
                <h2 id="hub-kpis-title" className={styles.sectionTitle}>
                  Shop performance
                </h2>
                {summaryError ? (
                  <ErrorState
                    variant="banner"
                    message="Couldn’t load the shop's stats"
                    action={errorAction(summaryQueries)}
                  />
                ) : (
                  <>
                    {summary.can('orders') && <HubKpiGrid tiles={shopSalesTiles(stats)} />}
                    <HubKpiGrid tiles={showKpis ? shopTiles(stats) : []} />
                  </>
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
          {/* The summary already holds this context's latest activity: in shop context only
              notifications about the shop's own orders and listings (filtered in the database). */}
          <HubActivity
            notifications={activity.slice(0, HUB_ACTIVITY_LIMIT)}
            isLoading={false}
            isError={summaryError}
            onRetry={() => void summary.summary.refetch()}
            shopName={isShopCtx ? (summary.shop?.shop_name ?? '') : undefined}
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

      {isMemberCtx && <RecentlyViewedStrip contained />}

      <SettingsRow
        type="nav"
        label="Sign out"
        onClick={() => void logout()}
        className={styles.logoutRow}
      />
    </div>
  );
}
