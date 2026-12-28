// src/features/dashboard/components/account-hub/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { SHOP_UPGRADE_DISMISSED_KEY } from '@/features/dashboard/constants';
import { buildDashboardSummary } from '@/features/dashboard/utils/build-dashboard-summary';
import type { DashboardSummaryRows } from '@/features/dashboard/types/summary';
import { headingOrderProblems, headingOutline } from '@/test-utils/heading-order';
import AccountHub from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));
const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
const shell = vi.hoisted(() => ({ onSell: vi.fn(), logout: vi.fn() }));
vi.mock('@/features/shell/hooks/use-sell-entry', () => ({
  useSellEntry: () => ({ onSell: shell.onSell, busy: false }),
}));
vi.mock('@/features/shell/hooks/use-logout', () => ({ useLogout: () => shell.logout }));
vi.mock('@/features/recently-viewed', () => ({ RecentlyViewedStrip: () => null }));

const svc = vi.hoisted(() => ({
  getMember: vi.fn(),
  getShop: vi.fn(),
  getShopsByMember: vi.fn(),
  getShopMembers: vi.fn(),
  getMyShopRole: vi.fn(),
  getOwnershipTransfer: vi.fn(),
  getDashboardSummary: vi.fn(),
  markAsRead: vi.fn(),
}));
vi.mock('@/features/members/services/member', () => ({ getMember: svc.getMember }));
vi.mock('@/features/shops/services/shop', () => ({
  getShop: svc.getShop,
  getShopsByMember: svc.getShopsByMember,
  getShopMembers: svc.getShopMembers,
  getMyShopRole: svc.getMyShopRole,
}));
vi.mock('@/features/shops/services/shop-ownership-transfer', () => ({
  getOwnershipTransfer: svc.getOwnershipTransfer,
}));
vi.mock('@/features/dashboard/services/dashboard-summary', () => ({
  getDashboardSummary: svc.getDashboardSummary,
}));
vi.mock('@/features/notifications/services/notifications', () => ({
  markAsRead: svc.markAsRead,
}));

/** The summary the API would send for these database rows (the real reducers, not a stub). */
function summaryFrom(rows: Partial<DashboardSummaryRows> = {}) {
  return buildDashboardSummary(
    {
      context: 'member',
      is_seller: false,
      payouts_ready: false,
      listings: { active: 0, draft: 0, views: 0, watchers: 0 },
      seller_orders: [],
      buyer_orders: [],
      offers: [],
      saved: 2,
      following: 0,
      unread_messages: 2,
      unread_notifications: 0,
      pending_invites: null,
      activity: [],
      ...rows,
    },
    { userId: 'user-1' },
  );
}

const member = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  first_name: 'Ava',
  last_name: 'Stone',
  slug: 'ava-stone',
  avatar_url: 'https://example.supabase.co/storage/v1/object/public/avatars/user-1.webp',
  bio: 'Fly angler',
  primary_species: ['trout'],
  primary_technique: ['fly'],
  home_state: 'MT',
  is_seller: false,
  is_stripe_connected: false,
  onboarding_completed_at: '2026-01-01T00:00:00Z',
  ...overrides,
});
const NONE = {
  listings: 'none',
  pricing: 'none',
  orders: 'none',
  messaging: 'none',
  shop_settings: 'none',
  members: 'none',
};
const role = (permissions: Record<string, string>) => ({
  shop_roles: { name: 'R', slug: 'r', permissions },
});

function renderHub() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(<AccountHub />, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  svc.getMember.mockResolvedValue(member());
  svc.getShop.mockResolvedValue({
    id: 'shop-1',
    shop_name: 'Reel Deals',
    slug: 'reel-deals',
    avatar_url: null,
    follower_count: 4,
  });
  svc.getShopsByMember.mockResolvedValue([]);
  svc.getShopMembers.mockResolvedValue([]);
  svc.getMyShopRole.mockResolvedValue(role(NONE));
  svc.getOwnershipTransfer.mockResolvedValue(null);
  svc.getDashboardSummary.mockResolvedValue(summaryFrom());
});

describe('AccountHub', () => {
  it('shows the skeleton status while auth is loading', () => {
    authState.isLoading = true;
    renderHub();
    expect(screen.getByRole('status')).toHaveTextContent('Loading your dashboard');
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('member (non-seller): welcome h1, StartSellingCta opens seller onboarding, no seller actions, Sign out calls useLogout', async () => {
    renderHub();
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        'Welcome Back, Ava Stone',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start Selling' }));
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(true);
    expect(screen.queryByRole('link', { name: /^listings/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^sales/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /payouts/i })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('2 items')).toBeInTheDocument());
    expect(screen.getByRole('link', { name: /messages/i })).toHaveAccessibleDescription('2 unread');
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));
    expect(shell.logout).toHaveBeenCalledTimes(1);
    expect(document.querySelector('main')).toBeNull();
  });

  it('member seller: tiles, seller actions, Payouts for every seller, upgrade prompt with snooze', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true, is_stripe_connected: true }));
    svc.getDashboardSummary.mockResolvedValue(
      summaryFrom({ is_seller: true, listings: { active: 3, draft: 1, views: 0, watchers: 0 } }),
    );
    renderHub();
    await waitFor(() => expect(screen.getByText('Active Listings')).toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /open your shop/i })).toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: /^listings/i })).toHaveAccessibleDescription('1 draft');
    expect(screen.getByRole('link', { name: /^sales/i })).toHaveAttribute(
      'href',
      '/dashboard/sales',
    );
    // Payouts works without a payout account, so every seller has it.
    expect(screen.getByRole('link', { name: /^payouts/i })).toHaveAttribute(
      'href',
      '/dashboard/payouts',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(localStorage.getItem(SHOP_UPGRADE_DISMISSED_KEY)).not.toBeNull();
    expect(screen.queryByRole('heading', { name: /open your shop/i })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /open your own shop/i })).toBeInTheDocument();
  });

  it('seller with zero listings gets the highlighted "Create Your First Listing" action wired to useSellEntry', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    renderHub();
    const cta = await screen.findByRole('button', { name: 'Create Your First Listing' });
    fireEvent.click(cta);
    expect(shell.onSell).toHaveBeenCalledTimes(1);
  });

  it('a seller sees their selling first and their buying beneath', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    svc.getDashboardSummary.mockResolvedValue(summaryFrom({ is_seller: true }));
    renderHub();
    const selling = await screen.findByRole('heading', { name: 'Your Selling' });
    const buying = screen.getByRole('heading', { name: 'Your Buying' });
    expect(selling.compareDocumentPosition(buying) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('a member who never sold sees their buying, with their orders’ next steps, and no selling', async () => {
    svc.getDashboardSummary.mockResolvedValue(
      summaryFrom({
        buyer_orders: [
          {
            id: 'o-1',
            status: 'paid',
            escrow_status: 'held',
            fulfillment_method: 'shipping',
            created_at: new Date().toISOString(),
            shipped_at: null,
            delivered_at: null,
            verification_deadline: null,
            released_at: null,
            buyer_accepted_at: null,
            carrier: null,
            listing: {
              title: 'Stradic reel',
              location_city: null,
              location_state: null,
              shop: null,
            },
            seller: { first_name: 'Tom', last_name: 'Baker', slug: null },
          },
        ],
      }),
    );
    renderHub();
    await screen.findByRole('heading', { name: 'Your Buying' });
    expect(screen.queryByRole('heading', { name: 'Your Selling' })).not.toBeInTheDocument();
    const row = await screen.findByRole('link', { name: /Stradic reel/ });
    expect(row).toHaveAttribute('href', '/dashboard/orders?orderId=o-1');
    expect(row).toHaveTextContent('Waiting to Ship');
  });

  it('onboarding-incomplete member sees a non-live nudge (no alert role)', async () => {
    svc.getMember.mockResolvedValue(member({ onboarding_completed_at: null }));
    renderHub();
    await waitFor(() =>
      expect(screen.getByText('Finish Setting Up Your Profile')).toBeInTheDocument(),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue Setup' }));
    expect(nav.push).toHaveBeenCalledWith('/onboarding');
  });

  it('member with shops: the switch row opens the context sheet', async () => {
    svc.getShopsByMember.mockResolvedValue([
      { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null },
    ]);
    renderHub();
    const row = await screen.findByRole('button', { name: /acting as ava stone/i });
    fireEvent.click(row);
    expect(useShellStore.getState().contextSheetOpen).toBe(true);
  });

  it('shop ctx with Orders: the shop’s real sales summary, Sales and Payouts (verify-seller #4)', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    svc.getShopsByMember.mockResolvedValue([
      { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null },
    ]);
    svc.getMyShopRole.mockResolvedValue(role({ ...NONE, listings: 'full', orders: 'full' }));
    const sale = {
      listing_id: 'l1',
      shipping_cost_cents: 0,
      shipped_at: null,
      delivered_at: null,
      verification_deadline: null,
      released_at: null,
      release_claimed_at: null,
      buyer_accepted_at: null,
      created_at: new Date().toISOString(),
      escrow_status: 'held',
    };
    svc.getDashboardSummary.mockResolvedValue(
      summaryFrom({
        context: 'shop',
        is_seller: true,
        seller_orders: [
          {
            ...sale,
            id: 'o1',
            status: 'paid',
            fulfillment_method: 'pickup',
            amount_cents: 10000,
            nessi_fee_cents: 600,
          },
          {
            ...sale,
            id: 'o2',
            status: 'shipped',
            fulfillment_method: 'shipping',
            amount_cents: 5000,
            nessi_fee_cents: 300,
          },
        ],
      }),
    );
    renderHub();
    await waitFor(() => expect(svc.getDashboardSummary).toHaveBeenCalled());
    expect(screen.queryByText(/shop sales reporting is coming/i)).not.toBeInTheDocument();
    expect(await screen.findByText('To Hand Over')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^sales/i })).toHaveAttribute(
      'href',
      '/dashboard/sales',
    );
    expect(screen.getByRole('link', { name: /^payouts/i })).toHaveAttribute(
      'href',
      '/dashboard/payouts',
    );
  });

  it('writes every tile figure with a thousands separator', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    svc.getShopsByMember.mockResolvedValue([
      { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null },
    ]);
    svc.getMyShopRole.mockResolvedValue(role({ ...NONE, listings: 'view' }));
    svc.getDashboardSummary.mockResolvedValue(
      summaryFrom({ listings: { active: 1, draft: 0, views: 2858, watchers: 1204 } }),
    );
    renderHub();
    expect(await screen.findByText('2,858')).toBeInTheDocument();
    expect(screen.getByText('1,204')).toBeInTheDocument();
    expect(screen.queryByText('2858')).not.toBeInTheDocument();
  });

  it('shop ctx (listings-only role): shop h1, no sales, no Sales/Payouts, gated services never called', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    svc.getShopsByMember.mockResolvedValue([
      { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null },
    ]);
    svc.getMyShopRole.mockResolvedValue(role({ ...NONE, listings: 'view' }));
    renderHub();
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Reel Deals'),
    );
    await waitFor(() => expect(screen.getByText('Total Views')).toBeInTheDocument());
    expect(screen.queryByText(/shop sales reporting is coming/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^sales/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /payouts/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^messages/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /notifications/i })).toHaveAttribute(
      'href',
      '/dashboard/notifications',
    );
    expect(svc.getOwnershipTransfer).not.toHaveBeenCalled();
    expect(svc.getShopMembers).not.toHaveBeenCalled();
  });

  it('a failing summary shows a per-section ErrorState whose Try again refetches', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    svc.getDashboardSummary.mockRejectedValue(new Error('boom'));
    renderHub();
    const banner = await screen.findByText('Couldn’t load your selling stats');
    expect(banner).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Try Again' })[0]);
    await waitFor(() => expect(svc.getDashboardSummary).toHaveBeenCalledTimes(2));
  });

  it('lays out once: every badge arrives with the hub, from one summary request', async () => {
    renderHub();
    const messages = await screen.findByRole('link', { name: /messages/i });
    expect(messages).toHaveAccessibleDescription('2 unread');
    expect(messages).not.toHaveAttribute('aria-busy', 'true');
    expect(svc.getDashboardSummary).toHaveBeenCalledTimes(1);
  });
});

describe('AccountHub heading outline (one h1, no skipped levels)', () => {
  async function outlineOnceLoaded(container: HTMLElement, settledHeading: string) {
    await screen.findByRole('heading', { name: settledHeading });
    // Let the remaining tiles settle before reading the outline.
    await waitFor(() => expect(headingOutline(container).length).toBeGreaterThan(1));
    return headingOrderProblems(container);
  }

  it('buyer', async () => {
    svc.getDashboardSummary.mockResolvedValue(summaryFrom());
    const { container } = renderHub();
    expect(await outlineOnceLoaded(container, 'Your Buying')).toEqual([]);
  });

  it('seller', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true, is_stripe_connected: true }));
    svc.getDashboardSummary.mockResolvedValue(
      summaryFrom({ is_seller: true, listings: { active: 3, draft: 1, views: 0, watchers: 0 } }),
    );
    const { container } = renderHub();
    expect(await outlineOnceLoaded(container, 'Your Selling')).toEqual([]);
  });

  it('shop', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    svc.getShopsByMember.mockResolvedValue([
      { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null },
    ]);
    svc.getMyShopRole.mockResolvedValue(role({ ...NONE, listings: 'full', orders: 'full' }));
    svc.getDashboardSummary.mockResolvedValue(summaryFrom({ context: 'shop', is_seller: true }));
    const { container } = renderHub();
    await screen.findByRole('heading', { level: 1, name: /Reel Deals/ });
    await waitFor(() => expect(headingOutline(container).length).toBeGreaterThan(1));
    expect(headingOrderProblems(container)).toEqual([]);
  });
});
