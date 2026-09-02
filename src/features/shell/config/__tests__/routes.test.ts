import { describe, it, expect } from 'vitest';
import {
  DASHBOARD_TITLES,
  DEFAULT_SHELL_CONFIG,
  SHELL_ROUTES,
  TABS,
  getDashboardTitle,
  getShellConfig,
  type ShellConfig,
} from '../routes';

type Expected = Pick<ShellConfig, 'activeTab' | 'bottomBar' | 'topBar' | 'topBarDesktop'> &
  Partial<Pick<ShellConfig, 'detailTitle' | 'backHref' | 'backLabel'>>;

const brand = (activeTab: ShellConfig['activeTab'] = null): Expected => ({
  activeTab,
  bottomBar: true,
  topBar: 'brand',
  topBarDesktop: 'brand',
});

const detail = (
  detailTitle: string,
  activeTab: ShellConfig['activeTab'] = null,
  backHref = '/dashboard',
  backLabel = 'Back to account',
): Expected => ({
  activeTab,
  bottomBar: true,
  topBar: 'detail',
  topBarDesktop: 'brand',
  detailTitle,
  backHref,
  backLabel,
});

const minimal: Expected = {
  activeTab: null,
  bottomBar: false,
  topBar: 'minimal',
  topBarDesktop: 'minimal',
};

const wizard: Expected = {
  activeTab: null,
  bottomBar: false,
  topBar: 'none',
  topBarDesktop: 'none',
};

const TABLE: Array<[string, Expected]> = [
  ['/', brand('home')],
  ['/search', brand('browse')],
  ['/search/', brand('browse')],
  ['/category/rods', brand('browse')],
  ['/sell', brand()],
  ['/member/alex', brand()],
  ['/shop/reel-deals', brand()],
  ['/shop/transfer/tok', minimal],
  ['/listing/abc', brand()],
  ['/cart', brand()],
  ['/unknown-route', brand()],
  ['/dashboard', detail('Account', null, '/', 'Back to home')],
  ['/dashboard/', detail('Account', null, '/', 'Back to home')],
  ['/dashboard/messages', detail('Inbox', 'inbox')],
  [
    '/dashboard/messages/abc',
    { activeTab: 'inbox', bottomBar: false, topBar: 'none', topBarDesktop: 'brand' },
  ],
  ['/dashboard/watchlist', detail('Saved', 'saved')],
  ['/dashboard/following', detail('Following', 'saved')],
  ['/dashboard/notifications', detail('Notifications')],
  ['/dashboard/account', detail('Account settings')],
  [
    '/dashboard/account/blocked-members',
    detail('Blocked members', null, '/dashboard/account', 'Back to account settings'),
  ],
  ['/dashboard/listings', detail('Listings')],
  ['/dashboard/listings/new', wizard],
  ['/dashboard/listings/abc/edit', wizard],
  ['/dashboard/orders', detail('Orders')],
  ['/dashboard/sales', detail('Sales')],
  ['/dashboard/payouts', detail('Payouts')],
  ['/dashboard/shop/create', detail('Create a shop')],
  ['/dashboard/shop/settings', detail('Shop settings')],
  ['/dashboard/shop/roles', detail('Roles & permissions')],
  ['/dashboard/something-new', detail('Account')],
  ['/onboarding', minimal],
  ['/auth/reset-password', minimal],
  ['/invite/tok', minimal],
];

describe('getShellConfig', () => {
  it.each(TABLE)('%s', (pathname, expected) => {
    const config = getShellConfig(pathname);
    expect(config.activeTab).toBe(expected.activeTab);
    expect(config.bottomBar).toBe(expected.bottomBar);
    expect(config.topBar).toBe(expected.topBar);
    expect(config.topBarDesktop).toBe(expected.topBarDesktop);
    expect(config.detailTitle).toBe(expected.detailTitle);
    expect(config.backHref).toBe(expected.backHref);
    expect(config.backLabel).toBe(expected.backLabel);
  });

  it('falls back to the default config (brand + pill) for unregistered paths', () => {
    expect(getShellConfig('/nowhere')).toEqual(DEFAULT_SHELL_CONFIG);
  });

  it('never mutates DEFAULT_SHELL_CONFIG', () => {
    getShellConfig('/dashboard/orders');
    expect(DEFAULT_SHELL_CONFIG).toEqual({
      activeTab: null,
      bottomBar: true,
      topBar: 'brand',
      topBarDesktop: 'brand',
    });
  });
});

describe('SHELL_ROUTES', () => {
  it('documents every row that hides the pill or a top bar', () => {
    for (const route of SHELL_ROUTES) {
      const hides =
        route.config.bottomBar === false ||
        route.config.topBar === 'none' ||
        route.config.topBarDesktop === 'none';
      if (hides) expect(route.note, JSON.stringify(route.match)).toBeTruthy();
    }
  });
});

describe('getDashboardTitle', () => {
  it('picks the longest matching key', () => {
    expect(getDashboardTitle('/dashboard/account/blocked-members')).toBe('Blocked members');
    expect(getDashboardTitle('/dashboard/orders/123')).toBe('Orders');
    expect(getDashboardTitle('/dashboard/shop/roles')).toBe('Roles & permissions');
  });

  it('falls back to Account', () => {
    expect(getDashboardTitle('/dashboard/unknown')).toBe('Account');
    expect(getDashboardTitle('/elsewhere')).toBe('Account');
  });

  it('has the fourteen titles', () => {
    expect(Object.keys(DASHBOARD_TITLES)).toHaveLength(14);
  });
});

describe('TABS', () => {
  it('is ordered home, browse, inbox, saved with the contract hrefs', () => {
    expect(TABS.map((t) => t.id)).toEqual(['home', 'browse', 'inbox', 'saved']);
    expect(TABS.map((t) => t.href)).toEqual([
      '/',
      '/search',
      '/dashboard/messages',
      '/dashboard/watchlist',
    ]);
  });

  it('gates only Inbox and Saved', () => {
    expect(TABS.map((t) => t.auth)).toEqual(['public', 'public', 'member', 'member']);
    expect(TABS.map((t) => t.gateReason)).toEqual([
      undefined,
      undefined,
      'inbox-guest',
      'saved-guest',
    ]);
  });

  it.each([
    ['/', ['home']],
    ['/search', ['browse']],
    ['/search?q=rod', ['browse']],
    ['/category/rods', ['browse']],
    ['/dashboard/messages', ['inbox']],
    ['/dashboard/messages/abc', ['inbox']],
    ['/dashboard/watchlist', ['saved']],
    ['/dashboard/following', ['saved']],
    ['/listing/abc', []],
  ])('isActive(%s) → %j', (pathname, active) => {
    expect(TABS.filter((t) => t.isActive(pathname)).map((t) => t.id)).toEqual(active);
  });
});
