/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import SideNav, { getActiveHref } from '../index';

// Mutable auth state so each test can pick the guest or signed-in path
const authState = vi.hoisted(() => ({
  user: null as { id: string } | null,
  isLoading: false,
}));

vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({
  pathname: '/dashboard',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

// Services are mocked (not the hooks) so the real Tanstack hooks run behind a fresh client
const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

const getShopsByMember = vi.hoisted(() => vi.fn());
const getMyShopRole = vi.hoisted(() => vi.fn());
vi.mock('@/features/shops/services/shop', () => ({ getShopsByMember, getMyShopRole }));

// The two unread counts come from the shell's badge hook (its own tests cover when each is on).
const badges = vi.hoisted(() => ({ inboxCount: 0, accountCount: 0 }));
vi.mock('@/features/shell/hooks/use-shell-badges', () => ({
  useShellBadges: () => ({
    inboxDot: badges.inboxCount > 0,
    accountDot: badges.accountCount > 0,
    ...badges,
  }),
}));

const MEMBER = { id: 'user-1', first_name: 'Alex', last_name: 'H', is_seller: false };

const STAFF_ROLE = {
  shop_roles: {
    name: 'Staff',
    slug: 'staff',
    permissions: {
      listings: 'view',
      pricing: 'none',
      orders: 'none',
      messaging: 'none',
      shop_settings: 'none',
      members: 'none',
    },
  },
};

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

function renderSideNav() {
  return render(<SideNav />, { wrapper: createWrapper() });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  nav.pathname = '/dashboard';
  badges.inboxCount = 0;
  badges.accountCount = 0;
  useContextStore.getState().reset();
  getMember.mockResolvedValue(MEMBER);
  getShopsByMember.mockResolvedValue([]);
  getMyShopRole.mockResolvedValue(null);
});

describe('getActiveHref', () => {
  it('matches the hub root exactly and never as a prefix', () => {
    const hrefs = ['/dashboard', '/dashboard/orders'];
    expect(getActiveHref('/dashboard', hrefs)).toBe('/dashboard');
    expect(getActiveHref('/dashboard/orders', hrefs)).toBe('/dashboard/orders');
    expect(getActiveHref('/dashboard/payouts', hrefs)).toBeNull();
  });

  it('prefers the longest matching prefix', () => {
    const hrefs = ['/dashboard/account', '/dashboard/account/blocked-members'];
    expect(getActiveHref('/dashboard/account/blocked-members', hrefs)).toBe(
      '/dashboard/account/blocked-members',
    );
    expect(getActiveHref('/dashboard/account', hrefs)).toBe('/dashboard/account');
  });

  it('treats nested routes as their parent item', () => {
    expect(getActiveHref('/dashboard/messages/thread-1', ['/dashboard/messages'])).toBe(
      '/dashboard/messages',
    );
    expect(getActiveHref('/dashboard/listings/abc/edit', ['/dashboard/listings'])).toBe(
      '/dashboard/listings',
    );
  });
});

describe('SideNav — landmark and current page', () => {
  it('renders a navigation landmark named Dashboard', () => {
    renderSideNav();
    expect(screen.getByRole('navigation', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('marks the current page with aria-current="page"', () => {
    nav.pathname = '/dashboard/orders';
    renderSideNav();
    expect(screen.getByRole('link', { name: 'Orders' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('keeps the parent item current on a nested route', () => {
    nav.pathname = '/dashboard/messages/thread-1';
    renderSideNav();
    expect(screen.getByRole('link', { name: 'Messages' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('marks only the hub root on /dashboard', () => {
    renderSideNav();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    expect(document.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
  });
});

describe('SideNav — blocks and counts', () => {
  it("sorts a seller's links under Buying, Selling and Settings, each a named list", async () => {
    getMember.mockResolvedValue({ ...MEMBER, is_seller: true });
    renderSideNav();
    await screen.findByRole('link', { name: 'Listings' });

    const names = (list: string) =>
      Array.from(screen.getByRole('list', { name: list }).querySelectorAll('a')).map(
        (a) => a.textContent,
      );
    expect(names('Buying')).toEqual(['Orders', 'Saved', 'Following']);
    expect(names('Selling').slice(0, 3)).toEqual(['Listings', 'Sales', 'Payouts']);
    expect(names('Settings')).toEqual(['Account']);
  });

  it('draws no Selling block for a member who has a shop and does not sell personally', async () => {
    getShopsByMember.mockResolvedValue([{ id: 'shop-1' }]);
    renderSideNav();
    await waitFor(() => expect(getShopsByMember).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByRole('list', { name: 'Selling' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('list', { name: 'Buying' })).toBeInTheDocument();
  });

  it('says how many are unread on Messages and Notifications, and nothing at zero', () => {
    badges.inboxCount = 3;
    renderSideNav();
    expect(screen.getByRole('link', { name: /Messages.*3 unread/ })).toHaveAttribute(
      'href',
      '/dashboard/messages',
    );
    expect(screen.getByRole('link', { name: 'Notifications' })).toBeInTheDocument();
  });
});

describe('SideNav — member context', () => {
  it('lists Notifications for members', () => {
    renderSideNav();
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveAttribute(
      'href',
      '/dashboard/notifications',
    );
  });

  it('offers Create a shop once shops resolve empty, and hides seller items for a non-seller', async () => {
    renderSideNav();
    expect(await screen.findByRole('link', { name: 'Create a Shop' })).toHaveAttribute(
      'href',
      '/dashboard/shop/create',
    );
    expect(screen.queryByRole('link', { name: 'Listings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sales' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Payouts' })).not.toBeInTheDocument();
  });

  it('shows Listings, Sales and Payouts for a seller', async () => {
    getMember.mockResolvedValue({ ...MEMBER, is_seller: true });
    renderSideNav();
    expect(await screen.findByRole('link', { name: 'Payouts' })).toHaveAttribute(
      'href',
      '/dashboard/payouts',
    );
    expect(screen.getByRole('link', { name: 'Listings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sales' })).toBeInTheDocument();
  });

  it('hides Create a shop while shops are loading and when the member has one', async () => {
    getShopsByMember.mockResolvedValue([{ id: 'shop-1', shop_name: 'Reel Deals' }]);
    renderSideNav();
    expect(screen.queryByRole('link', { name: 'Create a Shop' })).not.toBeInTheDocument();
    await waitFor(() => expect(getShopsByMember).toHaveBeenCalledWith('user-1'));
    expect(screen.queryByRole('link', { name: 'Create a Shop' })).not.toBeInTheDocument();
  });
});

describe('SideNav — shop context', () => {
  beforeEach(() => {
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    });
  });

  it('shows every shop item while permissions are pending', () => {
    getMyShopRole.mockReturnValue(new Promise(() => {}));
    renderSideNav();
    expect(screen.getByRole('link', { name: 'Shop Settings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Roles & Permissions' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Notifications' })).toBeInTheDocument();
  });

  it('gates items by permission once the role resolves, keeping Notifications ungated', async () => {
    getMyShopRole.mockResolvedValue(STAFF_ROLE);
    renderSideNav();
    await waitFor(() => expect(getMyShopRole).toHaveBeenCalledWith('shop-1'));
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Shop Settings' })).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('link', { name: 'Messages' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Roles & Permissions' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Listings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveAttribute(
      'href',
      '/dashboard/notifications',
    );
    expect(screen.queryByRole('link', { name: 'Payouts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create a Shop' })).not.toBeInTheDocument();
  });
});
