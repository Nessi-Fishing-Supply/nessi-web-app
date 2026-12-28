/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { ACCOUNT_MENU_ID, ACCOUNT_TRIGGER_ID } from '@/features/shell/constants';
import AccountTrigger from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({
  pathname: '/',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

const shopService = vi.hoisted(() => ({
  getShop: vi.fn(),
  getShopsByMember: vi.fn(),
  getMyShopRole: vi.fn(),
}));
vi.mock('@/features/shops/services/shop', () => shopService);

const notificationUnread = vi.hoisted(() => vi.fn());
vi.mock('@/features/notifications/services/notifications', () => ({
  getUnreadCount: notificationUnread,
}));

const messagingUnread = vi.hoisted(() => vi.fn());
vi.mock('@/features/messaging/services/messaging', () => ({ getUnreadCount: messagingUnread }));

const logout = vi.hoisted(() => vi.fn(() => new Promise<void>(() => {})));
vi.mock('@/features/auth/services/auth', () => ({ logout }));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const MEMBER = {
  id: 'user-1',
  first_name: 'Alex',
  last_name: 'Holloway',
  avatar_url: 'https://cdn.test/alex.webp',
  is_seller: false,
};

function renderTrigger() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AccountTrigger />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
  getMember.mockResolvedValue(MEMBER);
  shopService.getShopsByMember.mockResolvedValue([]);
  shopService.getShop.mockResolvedValue(null);
  shopService.getMyShopRole.mockResolvedValue(null);
  notificationUnread.mockResolvedValue({ count: 0 });
  messagingUnread.mockResolvedValue({ count: 0 });
});

describe('AccountTrigger', () => {
  it('renders a fixed aria-hidden placeholder while auth is loading', () => {
    authState.isLoading = true;
    const { container } = renderTrigger();
    expect(container.querySelector('span[aria-hidden="true"]')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('guest: renders a Sign in button that opens the login modal with returnFocusTo', () => {
    renderTrigger();
    const button = screen.getByRole('button', { name: 'Sign In' });
    fireEvent.click(button);
    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(useAuthModalStore.getState().returnFocusTo).toBe(button);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('member: renders the hub link and the popover trigger around a decorative avatar', async () => {
    authState.user = { id: 'user-1' };
    renderTrigger();

    const link = await screen.findByRole('link', { name: 'Account' });
    expect(link).toHaveAttribute('href', '/dashboard');
    expect(link.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(within(link).queryByRole('img')).not.toBeInTheDocument();

    const trigger = screen.getByRole('button', { name: 'Account' });
    expect(trigger).toHaveAttribute('id', ACCOUNT_TRIGGER_ID);
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-controls', ACCOUNT_MENU_ID);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('member: clicking the trigger toggles the popover and aria-expanded', async () => {
    authState.user = { id: 'user-1' };
    renderTrigger();
    const trigger = await screen.findByRole('button', { name: 'Account' });

    fireEvent.click(trigger);
    expect(useShellStore.getState().accountMenuOpen).toBe(true);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    // The popover's code is split out of the shell, so it arrives a tick after the first open.
    expect(await screen.findByRole('dialog', { name: 'Account' })).toBeInTheDocument();

    fireEvent.click(trigger);
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('member with unread notifications: names both controls "Account, new notifications"', async () => {
    authState.user = { id: 'user-1' };
    notificationUnread.mockResolvedValue({ count: 2 });
    renderTrigger();
    expect(
      await screen.findByRole('link', { name: 'Account, new notifications' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Account, new notifications' })).toBeInTheDocument();
  });
});
