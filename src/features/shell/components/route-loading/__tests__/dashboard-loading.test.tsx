/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const nav = vi.hoisted(() => ({ pathname: '/dashboard/orders' }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));
vi.mock('@/features/auth/context', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/features/members/hooks/use-member', () => ({ useMember: () => ({ data: undefined }) }));

import DashboardLoading, { dashboardLoadingKind } from '../dashboard-loading';

describe('dashboardLoadingKind', () => {
  it.each([
    ['/dashboard', 'hub'],
    ['/dashboard/', 'hub'],
    ['/dashboard/messages', 'inbox'],
    ['/dashboard/messages/7e570004', 'thread'],
    ['/dashboard/orders', 'orders'],
    ['/dashboard/sales', 'sales'],
    ['/dashboard/listings', 'listings'],
    ['/dashboard/notifications', 'notifications'],
    ['/dashboard/watchlist', 'saved'],
    ['/dashboard/payouts', 'payouts'],
    ['/dashboard/following', 'rows'],
  ])('%s loads as its own page: %s', (path, kind) => {
    expect(dashboardLoadingKind(path)).toBe(kind);
  });

  it('gives every form-like page the reading column, the listing wizards included', () => {
    for (const path of [
      '/dashboard/account',
      '/dashboard/account/blocked-members',
      '/dashboard/shop/settings',
      '/dashboard/shop/create',
      '/dashboard/listings/new',
      '/dashboard/listings/abc/edit',
      '/dashboard/somewhere-new',
    ]) {
      expect(dashboardLoadingKind(path)).toBe('form');
    }
  });
});

describe('DashboardLoading', () => {
  beforeEach(() => {
    nav.pathname = '/dashboard/orders';
  });
  afterEach(cleanup);

  it.each([
    '/dashboard',
    '/dashboard/orders',
    '/dashboard/sales',
    '/dashboard/listings',
    '/dashboard/messages',
    '/dashboard/messages/t-1',
    '/dashboard/notifications',
    '/dashboard/watchlist',
    '/dashboard/payouts',
    '/dashboard/following',
    '/dashboard/account',
  ])('announces %s as loading once, with no heading of its own', (path) => {
    nav.pathname = path;
    render(<DashboardLoading />);
    const regions = screen.getAllByRole('status');
    expect(regions).toHaveLength(1);
    expect(regions[0]).toHaveAttribute('aria-busy', 'true');
    // The page that arrives brings the one <h1>; a second one here would be read twice.
    expect(screen.queryByRole('heading')).toBeNull();
  });
});
