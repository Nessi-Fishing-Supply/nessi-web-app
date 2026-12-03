// src/features/dashboard/components/account-hub/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { SHOP_UPGRADE_DISMISSED_KEY } from '@/features/dashboard/constants';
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
  getShopInvites: vi.fn(),
  getOwnershipTransfer: vi.fn(),
  getSellerListings: vi.fn(),
  getSellerOrders: vi.fn(),
  getOrders: vi.fn(),
  getSellerBalance: vi.fn(),
  getWatchedListings: vi.fn(),
  getFollowing: vi.fn(),
  getMessagingUnreadCount: vi.fn(),
  getNotifications: vi.fn(),
  getNotificationUnreadCount: vi.fn(),
  markAsRead: vi.fn(),
}));
vi.mock('@/features/members/services/member', () => ({ getMember: svc.getMember }));
vi.mock('@/features/shops/services/shop', () => ({
  getShop: svc.getShop,
  getShopsByMember: svc.getShopsByMember,
  getShopMembers: svc.getShopMembers,
  getMyShopRole: svc.getMyShopRole,
}));
vi.mock('@/features/shops/services/shop-invites', () => ({ getShopInvites: svc.getShopInvites }));
vi.mock('@/features/shops/services/shop-ownership-transfer', () => ({
  getOwnershipTransfer: svc.getOwnershipTransfer,
}));
vi.mock('@/features/listings/services/listing', () => ({
  getSellerListings: svc.getSellerListings,
}));
vi.mock('@/features/orders/services/order', () => ({
  getSellerOrders: svc.getSellerOrders,
  getOrders: svc.getOrders,
}));
vi.mock('@/features/orders/services/payout', () => ({ getSellerBalance: svc.getSellerBalance }));
vi.mock('@/features/watchlist/services/watchlist', () => ({
  getWatchedListings: svc.getWatchedListings,
}));
vi.mock('@/features/follows/services/follow', () => ({ getFollowing: svc.getFollowing }));
vi.mock('@/features/messaging/services/messaging', () => ({
  getUnreadCount: svc.getMessagingUnreadCount,
}));
vi.mock('@/features/notifications/services/notifications', () => ({
  getNotifications: svc.getNotifications,
  getUnreadCount: svc.getNotificationUnreadCount,
  markAsRead: svc.markAsRead,
}));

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
const listing = (id: string, status = 'active') => ({
  id,
  status,
  view_count: 0,
  watcher_count: 0,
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
  svc.getShopInvites.mockResolvedValue([]);
  svc.getOwnershipTransfer.mockResolvedValue(null);
  svc.getSellerListings.mockResolvedValue([]);
  svc.getSellerOrders.mockResolvedValue([]);
  svc.getOrders.mockResolvedValue([]);
  svc.getSellerBalance.mockResolvedValue({ available: 12500, pending: 0 });
  svc.getWatchedListings.mockResolvedValue([{ id: 'w1' }, { id: 'w2' }]);
  svc.getFollowing.mockResolvedValue([]);
  svc.getMessagingUnreadCount.mockResolvedValue({ count: 2 });
  svc.getNotifications.mockResolvedValue({ notifications: [], total: 0 });
  svc.getNotificationUnreadCount.mockResolvedValue({ count: 0 });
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
        'Welcome back, Ava Stone',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start selling' }));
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
    svc.getSellerListings.mockResolvedValue([
      listing('a'),
      listing('b'),
      listing('c'),
      listing('d', 'draft'),
    ]);
    renderHub();
    await waitFor(() => expect(screen.getByText('Active listings')).toBeInTheDocument());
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

  it('seller with zero listings gets the highlighted "Create your first listing" action wired to useSellEntry', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    renderHub();
    const cta = await screen.findByRole('button', { name: 'Create your first listing' });
    fireEvent.click(cta);
    expect(shell.onSell).toHaveBeenCalledTimes(1);
  });

  it('a seller sees their selling first and their buying beneath', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    renderHub();
    const selling = await screen.findByRole('heading', { name: 'Your selling' });
    const buying = screen.getByRole('heading', { name: 'Your buying' });
    expect(selling.compareDocumentPosition(buying) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('a member who never sold sees their buying, with their orders’ next steps, and no selling', async () => {
    svc.getOrders.mockResolvedValue([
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
        listing: { title: 'Stradic reel', cover_photo_url: null },
        seller: { first_name: 'Tom', last_name: 'Baker' },
      },
    ]);
    renderHub();
    await screen.findByRole('heading', { name: 'Your buying' });
    expect(screen.queryByRole('heading', { name: 'Your selling' })).not.toBeInTheDocument();
    const row = await screen.findByRole('link', { name: /Stradic reel/ });
    expect(row).toHaveAttribute('href', '/dashboard/orders?orderId=o-1');
    expect(row).toHaveTextContent('Waiting to ship');
  });

  it('onboarding-incomplete member sees a non-live nudge (no alert role)', async () => {
    svc.getMember.mockResolvedValue(member({ onboarding_completed_at: null }));
    renderHub();
    await waitFor(() =>
      expect(screen.getByText('Finish setting up your profile')).toBeInTheDocument(),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue setup' }));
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
    svc.getSellerOrders.mockResolvedValue([
      {
        id: 'o1',
        status: 'paid',
        escrow_status: 'held',
        fulfillment_method: 'pickup',
        amount_cents: 10000,
        nessi_fee_cents: 600,
        created_at: new Date().toISOString(),
        buyer_accepted_at: null,
      },
      {
        id: 'o2',
        status: 'shipped',
        escrow_status: 'held',
        fulfillment_method: 'shipping',
        amount_cents: 5000,
        nessi_fee_cents: 300,
        created_at: new Date().toISOString(),
        buyer_accepted_at: null,
      },
    ]);
    renderHub();
    await waitFor(() => expect(svc.getSellerOrders).toHaveBeenCalled());
    expect(screen.queryByText(/shop sales reporting is coming/i)).not.toBeInTheDocument();
    expect(await screen.findByText('To hand over')).toBeInTheDocument();
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^sales/i })).toHaveAttribute(
      'href',
      '/dashboard/sales',
    );
    expect(screen.getByRole('link', { name: /^payouts/i })).toHaveAttribute(
      'href',
      '/dashboard/payouts',
    );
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
    await waitFor(() => expect(screen.getByText('Total views')).toBeInTheDocument());
    expect(screen.queryByText(/shop sales reporting is coming/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^sales/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /payouts/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^messages/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /notifications/i })).toHaveAttribute(
      'href',
      '/dashboard/notifications',
    );
    expect(svc.getShopInvites).not.toHaveBeenCalled();
    expect(svc.getOwnershipTransfer).not.toHaveBeenCalled();
    expect(svc.getShopMembers).not.toHaveBeenCalled();
    expect(svc.getMessagingUnreadCount).not.toHaveBeenCalled();
    expect(svc.getSellerBalance).not.toHaveBeenCalled();
    expect(svc.getSellerOrders).not.toHaveBeenCalled();
  });

  it('a failing seller query shows a per-section ErrorState whose Try again refetches', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    svc.getSellerListings.mockRejectedValue(new Error('boom'));
    renderHub();
    const banner = await screen.findByText('Couldn’t load your selling stats');
    expect(banner).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(svc.getSellerListings).toHaveBeenCalledTimes(2));
  });

  it('count badges reserve a "—" slot with aria-busy while loading, then show the number', async () => {
    let resolveUnread: (value: { count: number }) => void = () => {};
    svc.getMessagingUnreadCount.mockReturnValue(
      new Promise<{ count: number }>((resolve) => {
        resolveUnread = resolve;
      }),
    );
    renderHub();
    const messages = await screen.findByRole('link', { name: /messages/i });
    expect(messages).toHaveAttribute('aria-busy', 'true');
    expect(messages).toHaveTextContent('—');
    resolveUnread({ count: 2 });
    await waitFor(() => expect(messages).toHaveAccessibleDescription('2 unread'));
    expect(messages).not.toHaveAttribute('aria-busy', 'true');
    expect(messages).not.toHaveTextContent('—');
    expect(messages).toHaveTextContent('2');
  });
});
