import { describe, it, expect } from 'vitest';
import {
  DEFAULT_SHELL_CONFIG,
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
  backLabel = 'Back to Account',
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
  ['/shops', brand('browse')],
  ['/shop/transfer/tok', minimal],
  ['/checkout', minimal],
  ['/checkout/complete', minimal],
  [
    '/listing/abc',
    {
      ...brand(),
      bottomBar: false,
      backHref: '/search',
      backLabel: 'Back to Browse',
    },
  ],
  [
    '/cart',
    {
      ...brand(),
      bottomBar: false,
      backHref: '/search',
      backLabel: 'Continue Shopping',
    },
  ],
  ['/buying', brand()],
  ['/help', brand()],
  ['/unknown-route', brand()],
  ['/dashboard', detail('Account', null, '/', 'Back to Home')],
  ['/dashboard/', detail('Account', null, '/', 'Back to Home')],
  ['/dashboard/messages', detail('Messages', 'inbox')],
  [
    '/dashboard/messages/abc',
    { activeTab: 'inbox', bottomBar: false, topBar: 'none', topBarDesktop: 'brand' },
  ],
  ['/dashboard/watchlist', detail('Saved', 'saved')],
  ['/dashboard/following', detail('Following', 'saved')],
  ['/dashboard/notifications', detail('Notifications')],
  ['/dashboard/account', detail('Account Settings')],
  [
    '/dashboard/account/blocked-members',
    detail('Blocked Members', null, '/dashboard/account', 'Back to Account Settings'),
  ],
  ['/dashboard/listings', detail('Listings')],
  ['/dashboard/listings/new', wizard],
  ['/dashboard/listings/abc/edit', wizard],
  ['/dashboard/orders', detail('Orders')],
  ['/dashboard/sales', detail('Sales')],
  ['/dashboard/payouts', detail('Payouts')],
  ['/dashboard/shop/create', detail('Create a Shop')],
  ['/dashboard/shop/settings', detail('Shop Settings')],
  ['/dashboard/shop/roles', detail('Roles & Permissions')],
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
      sellBand: true,
    });
  });
});

describe('sellBand', () => {
  it.each([
    '/cart',
    '/checkout',
    '/checkout/success',
    '/terms',
    '/privacy',
    '/help',
    '/buying',
    '/sell',
  ])('is off on %s', (pathname) => {
    expect(getShellConfig(pathname).sellBand).toBe(false);
  });

  it.each([
    '/',
    '/search',
    '/category/rods',
    '/listing/abc',
    '/shop/reel-deals',
    '/member/alex',
    '/about',
    '/this-url-does-not-exist',
  ])('stays on at %s', (pathname) => {
    expect(getShellConfig(pathname).sellBand).toBe(true);
  });
});

describe('getDashboardTitle', () => {
  it('picks the longest matching key', () => {
    expect(getDashboardTitle('/dashboard/account/blocked-members')).toBe('Blocked Members');
    expect(getDashboardTitle('/dashboard/orders/123')).toBe('Orders');
    expect(getDashboardTitle('/dashboard/shop/roles')).toBe('Roles & Permissions');
  });

  it('falls back to Account', () => {
    expect(getDashboardTitle('/dashboard/unknown')).toBe('Account');
    expect(getDashboardTitle('/elsewhere')).toBe('Account');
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

  it('gates only Messages and Saved', () => {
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
    ['/shops', ['browse']],
    ['/shop/reel-deals', []],
    ['/dashboard/messages', ['inbox']],
    ['/dashboard/messages/abc', ['inbox']],
    ['/dashboard/watchlist', ['saved']],
    ['/dashboard/following', ['saved']],
    ['/listing/abc', []],
  ])('isActive(%s) → %j', (pathname, active) => {
    expect(TABS.filter((t) => t.isActive(pathname)).map((t) => t.id)).toEqual(active);
  });
});
