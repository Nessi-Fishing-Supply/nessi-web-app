'use client';

import type { ComponentProps } from 'react';
import { HiInbox, HiOutlineBell, HiOutlineShoppingBag, HiOutlineTag } from 'react-icons/hi';
import HubKpiGrid from '@/features/dashboard/components/hub-kpi-grid';
import HubQuickActions from '@/features/dashboard/components/hub-quick-actions';
import HubSalesCard from '@/features/dashboard/components/hub-sales-card';
import styles from './hub-showcase.module.scss';

type KpiTiles = ComponentProps<typeof HubKpiGrid>['tiles'];
type QuickActions = ComponentProps<typeof HubQuickActions>['actions'];

const SELLER_TILES: KpiTiles = [
  { id: 'active', label: 'Active listings', value: '12' },
  { id: 'to-ship', label: 'To ship', value: '2' },
  { id: 'escrow', label: 'Pending escrow', value: '$412.50' },
  {
    id: 'month',
    label: 'Sales this month',
    value: '5',
    trend: { direction: 'up', value: '+25%', period: 'vs last month' },
  },
];

const LOADING_TILES: KpiTiles = [
  { id: 'active', label: 'Active listings', value: '—', isLoading: true },
  { id: 'to-ship', label: 'To ship', value: '—', isLoading: true },
  { id: 'escrow', label: 'Pending escrow', value: '—', isLoading: true },
  { id: 'month', label: 'Sales this month', value: '—', isLoading: true },
];

const SHOP_TILES: KpiTiles = [
  { id: 'active', label: 'Active', value: '31' },
  { id: 'drafts', label: 'Drafts', value: '4' },
  { id: 'views', label: 'Total views', value: '1,284' },
  { id: 'watchers', label: 'Watchers', value: '57' },
];

const SHOP_NOTE =
  'Shop sales reporting is coming — your personal sales are under your member profile';

const ACTIONS: QuickActions = [
  {
    id: 'messages',
    icon: <HiInbox />,
    label: 'Messages',
    href: '/dashboard/messages',
    badge: 3,
    badgeLabel: '3 unread',
  },
  {
    id: 'notifications',
    icon: <HiOutlineBell />,
    label: 'Notifications',
    href: '/dashboard/notifications',
    badge: 1,
    badgeLabel: '1 unread',
  },
  {
    id: 'orders',
    icon: <HiOutlineShoppingBag />,
    label: 'Orders',
    href: '/dashboard/orders',
    badge: 2,
    badgeLabel: '2 active orders',
    subtitle: '1 awaiting your confirmation',
  },
  {
    id: 'listings',
    icon: <HiOutlineTag />,
    label: 'Listings',
    href: '/dashboard/listings',
    badge: 4,
    badgeLabel: '4 drafts',
  },
];

const WEEKLY_ORDERS = [1, 0, 2, 3, 1, 4, 2, 5];

export default function HubShowcase() {
  return (
    <div className={styles.root}>
      <div className={styles.block}>
        <p className={styles.label}>Account hub · KPI grid (member seller)</p>
        <HubKpiGrid tiles={SELLER_TILES} />
      </div>

      <div className={styles.block}>
        <p className={styles.label}>Account hub · KPI grid (loading)</p>
        <HubKpiGrid tiles={LOADING_TILES} />
      </div>

      <div className={styles.block}>
        <p className={styles.label}>Account hub · KPI grid (shop context, no trend)</p>
        <HubKpiGrid tiles={SHOP_TILES} note={SHOP_NOTE} />
      </div>

      <div className={styles.block}>
        <p className={styles.label}>
          Account hub · quick actions (badge text via aria-describedby)
        </p>
        <HubQuickActions actions={ACTIONS} />
      </div>

      <div className={styles.block}>
        <p className={styles.label}>Account hub · sales card (8 weekly buckets)</p>
        <HubSalesCard weeklyOrders={WEEKLY_ORDERS} ordersLast8Weeks={18} ordersThisWeek={5} />
      </div>
    </div>
  );
}
