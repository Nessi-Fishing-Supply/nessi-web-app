'use client';

import { usePathname } from 'next/navigation';

import Skeleton, { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import { useAuth } from '@/features/auth/context';
import HubSkeleton from '@/features/dashboard/components/hub-skeleton';
import ListingGrid from '@/features/listings/components/listing-grid';
import ListingSkeleton from '@/features/listings/components/listing-skeleton';
import { useMember } from '@/features/members/hooks/use-member';
import OrderCardSkeleton from '@/features/orders/components/order-card-skeleton';

import { ControlRow, ItemBones, TitleBone } from './parts';
import styles from './route-loading.module.scss';

export type DashboardLoadingKind =
  | 'hub'
  | 'orders'
  | 'sales'
  | 'listings'
  | 'inbox'
  | 'thread'
  | 'notifications'
  | 'saved'
  | 'payouts'
  | 'rows'
  | 'form';

/**
 * Which page of the account area is on its way, from the path alone. One `loading.tsx` serves the
 * whole segment (it sits beside the layout, inside the side navigation), so the shape has to be
 * chosen here: the hub, a list beside a detail panel, a grid of saved gear, the inbox, a form.
 */
export function dashboardLoadingKind(pathname: string): DashboardLoadingKind {
  const path = pathname.replace(/\/+$/, '');
  const under = (prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

  if (path === '/dashboard') return 'hub';
  if (path === '/dashboard/messages') return 'inbox';
  if (under('/dashboard/messages')) return 'thread';
  if (under('/dashboard/orders')) return 'orders';
  if (under('/dashboard/sales')) return 'sales';
  if (path === '/dashboard/listings') return 'listings';
  if (under('/dashboard/notifications')) return 'notifications';
  if (under('/dashboard/watchlist')) return 'saved';
  if (under('/dashboard/payouts')) return 'payouts';
  if (under('/dashboard/following')) return 'rows';
  // Account settings, shop settings, roles, a new shop, the listing wizards: a reading column.
  return 'form';
}

/** The status tabs above a seller's lists: pills at the tabs' height, in a row as tall as they are. */
function TabBones() {
  return (
    <ControlRow>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} height="button-sm" width="thumb-xl" radius="pill" />
      ))}
    </ControlRow>
  );
}

function Hub() {
  // The member arrives with the layout (its identity prefetch), so the hub that is coming is
  // already known: a seller's tiles and actions, or a buyer's.
  const { user } = useAuth();
  const { data: member } = useMember(user?.id ?? '', !!user);
  return (
    <div className={styles.page}>
      <HubSkeleton variant={member?.is_seller ? 'seller' : 'buyer'} />
    </div>
  );
}

function Inbox({ thread }: { thread: boolean }) {
  return (
    <SkeletonGroup label={thread ? 'Loading the conversation' : 'Loading your messages'}>
      <span className={styles.inbox} data-thread={thread}>
        <span className={styles.threads}>
          <span className={styles.threadsHead}>
            <TitleBone width="50%" />
            <ControlRow>
              {[0, 1, 2, 3].map((i) => (
                <SkeletonText key={i} width="spacing-1000" />
              ))}
            </ControlRow>
          </span>
          <ItemBones count={6} />
        </span>
        <span className={styles.chat}>
          {thread &&
            ['55%', '40%', '62%', '35%'].map((width) => (
              <Skeleton
                key={width}
                className={styles.bubble}
                height="thumb-sm"
                width={width}
                radius="lg"
              />
            ))}
        </span>
      </span>
    </SkeletonGroup>
  );
}

/**
 * The account area while a page of it loads, inside the layout (the side navigation stays put):
 * the title's place, then the page's own shape, so the list, grid or panel that arrives replaces
 * bones of its size instead of three anonymous blocks.
 */
export default function DashboardLoading() {
  const kind = dashboardLoadingKind(usePathname() ?? '/dashboard');

  if (kind === 'hub') return <Hub />;
  if (kind === 'inbox' || kind === 'thread') return <Inbox thread={kind === 'thread'} />;

  if (kind === 'form') {
    return (
      <SkeletonGroup label="Loading" className={styles.form}>
        <TitleBone />
        <SkeletonText width="60%" size="sm" />
        {[0, 1].map((i) => (
          <span key={i} className={styles.card}>
            <SkeletonText width="30%" size="lg" />
            <Skeleton height="input" />
            <Skeleton height="input" />
            <Skeleton height="input" />
          </span>
        ))}
      </SkeletonGroup>
    );
  }

  return (
    <SkeletonGroup label="Loading" className={styles.page}>
      {kind === 'listings' ? (
        <ControlRow ends>
          <TitleBone />
          <Skeleton height="button" width="thumb-2xl" radius="pill" />
        </ControlRow>
      ) : (
        <TitleBone />
      )}

      {(kind === 'orders' || kind === 'sales') && (
        <div className={styles.split}>
          <div className={styles.stack}>
            {kind === 'sales' && <TabBones />}
            <OrderCardSkeleton count={5} />
          </div>
          <span className={`${styles.card} ${styles.panel}`}>
            <SkeletonText width="50%" size="lg" />
            <SkeletonText width="80%" />
            <SkeletonText width="65%" />
          </span>
        </div>
      )}

      {kind === 'listings' && (
        <>
          <TabBones />
          <div className={styles.stack}>
            <SkeletonText width="spacing-1000" size="sm" />
            <Skeleton height="input" />
          </div>
          <div className={styles.rows}>
            <OrderCardSkeleton count={5} />
          </div>
        </>
      )}

      {(kind === 'notifications' || kind === 'rows') && (
        <span className={`${styles.card} ${styles.list}`}>
          <ItemBones count={8} />
        </span>
      )}

      {kind === 'saved' && (
        <ListingGrid>
          <ListingSkeleton count={8} />
        </ListingGrid>
      )}

      {kind === 'payouts' && (
        <div className={styles.tiles}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={styles.card}>
              <SkeletonText width="50%" size="sm" />
              <SkeletonText width="35%" size="lg" />
              <SkeletonText width="70%" size="sm" />
            </span>
          ))}
        </div>
      )}
    </SkeletonGroup>
  );
}
