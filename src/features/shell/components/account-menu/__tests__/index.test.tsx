/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { ACCOUNT_MENU_ID, ACCOUNT_TRIGGER_ID } from '@/features/shell/constants';
import AccountMenu, { canAccessShopFeature } from '../index';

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

// Never resolves, so useLogout never reaches its hard `window.location.href` redirect.
const logout = vi.hoisted(() => vi.fn(() => new Promise<void>(() => {})));
vi.mock('@/features/auth/services/auth', () => ({ logout }));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const MEMBER = {
  id: 'user-1',
  first_name: 'Alex',
  last_name: 'Holloway',
  avatar_url: null,
  is_seller: false,
};
const SHOP = { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null, slug: 'reel-deals' };

function tree(queryClient: QueryClient) {
  return (
    <QueryClientProvider client={queryClient}>
      <button type="button" id={ACCOUNT_TRIGGER_ID}>
        Trigger
      </button>
      <button type="button">Outside</button>
      <AccountMenu />
    </QueryClientProvider>
  );
}

function renderMenu() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(tree(queryClient));
  return { ...view, rerenderMenu: () => view.rerender(tree(queryClient)) };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  nav.pathname = '/';
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  getMember.mockResolvedValue(MEMBER);
  shopService.getShopsByMember.mockResolvedValue([]);
  shopService.getShop.mockResolvedValue(SHOP);
  shopService.getMyShopRole.mockResolvedValue(null);
  notificationUnread.mockResolvedValue({ count: 0 });
  messagingUnread.mockResolvedValue({ count: 0 });
  logout.mockImplementation(() => new Promise<void>(() => {}));
});

describe('AccountMenu', () => {
  it('renders nothing while the store says closed', () => {
    renderMenu();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders a non-modal dialog named Account with the member links in order', async () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();

    const dialog = screen.getByRole('dialog', { name: 'Account' });
    expect(dialog).toHaveAttribute('id', ACCOUNT_MENU_ID);
    expect(dialog).not.toHaveAttribute('aria-modal');

    await screen.findByText('Alex Holloway');
    // "Create a shop" appears only once the shops query has settled (loading counts as
    // "has shops"), so wait for it before snapshotting the full link order.
    await screen.findByRole('link', { name: 'Create a shop' });
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(links).toEqual([
      '/dashboard',
      '/dashboard/notifications',
      '/dashboard/messages',
      '/dashboard/orders',
      '/dashboard/watchlist',
      '/dashboard/following',
      '/dashboard/shop/create',
      '/dashboard/account',
    ]);
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  it('adds Listings, Sales and Payouts for a member seller', async () => {
    getMember.mockResolvedValue({ ...MEMBER, is_seller: true });
    useShellStore.getState().openAccountMenu();
    renderMenu();

    expect(await screen.findByRole('link', { name: 'Listings' })).toHaveAttribute(
      'href',
      '/dashboard/listings',
    );
    expect(screen.getByRole('link', { name: 'Sales' })).toHaveAttribute('href', '/dashboard/sales');
    expect(screen.getByRole('link', { name: 'Payouts' })).toHaveAttribute(
      'href',
      '/dashboard/payouts',
    );
  });

  it('gates shop items by permission in shop context and shows the identity line', async () => {
    shopService.getShopsByMember.mockResolvedValue([SHOP]);
    shopService.getMyShopRole.mockResolvedValue({
      shop_roles: {
        slug: 'manager',
        permissions: {
          listings: 'full',
          pricing: 'none',
          orders: 'none',
          messaging: 'none',
          shop_settings: 'full',
          members: 'none',
        },
      },
    });
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    });
    useShellStore.getState().openAccountMenu();
    renderMenu();

    expect(await screen.findByRole('link', { name: 'Shop Settings' })).toHaveAttribute(
      'href',
      '/dashboard/shop/settings',
    );
    expect(screen.getByRole('link', { name: 'Listings' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Roles & permissions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Payouts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create a shop' })).not.toBeInTheDocument();
    // The role's permissions gate messaging: 'none', so Messages must not appear —
    // matches SideNav's `requiredFeature: 'messaging'` gate on the same destination.
    expect(screen.queryByRole('link', { name: 'Messages' })).not.toBeInTheDocument();
    expect(
      await screen.findByText('Acting as Reel Deals · Logged in as Alex Holloway'),
    ).toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Act as' })).toBeInTheDocument();
    expect(messagingUnread).not.toHaveBeenCalled();
  });

  it('shows Messages in shop context once the messaging permission grants view access', async () => {
    shopService.getShopsByMember.mockResolvedValue([SHOP]);
    shopService.getMyShopRole.mockResolvedValue({
      shop_roles: {
        slug: 'manager',
        permissions: {
          listings: 'none',
          pricing: 'none',
          orders: 'none',
          messaging: 'view',
          shop_settings: 'none',
          members: 'none',
        },
      },
    });
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    });
    useShellStore.getState().openAccountMenu();
    renderMenu();

    expect(await screen.findByRole('link', { name: 'Messages' })).toHaveAttribute(
      'href',
      '/dashboard/messages',
    );
  });

  it('shows a New pill on Notifications when there are unread notifications', async () => {
    notificationUnread.mockResolvedValue({ count: 3 });
    useShellStore.getState().openAccountMenu();
    renderMenu();
    expect(await screen.findByRole('link', { name: 'Notifications New' })).toBeInTheDocument();
  });

  it('closes on Escape and restores focus to the trigger', () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
    expect(document.activeElement).toBe(document.getElementById(ACCOUNT_TRIGGER_ID));
  });

  it('closes when focus leaves the dialog but not when it moves inside it', () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    const dialog = screen.getByRole('dialog', { name: 'Account' });

    fireEvent.focusOut(dialog, { relatedTarget: screen.getByRole('link', { name: 'Orders' }) });
    expect(useShellStore.getState().accountMenuOpen).toBe(true);

    fireEvent.focusOut(dialog, { relatedTarget: screen.getByRole('button', { name: 'Outside' }) });
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
  });

  it('does not close on a focusout with no relatedTarget (Chrome fires this for clicks inside the panel)', () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    const dialog = screen.getByRole('dialog', { name: 'Account' });

    fireEvent.focusOut(dialog, { relatedTarget: null });
    expect(useShellStore.getState().accountMenuOpen).toBe(true);
  });

  it('does not trap Tab', () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    const dialog = screen.getByRole('dialog', { name: 'Account' });
    expect(fireEvent.keyDown(dialog, { key: 'Tab' })).toBe(true);
  });

  it('closes on a click outside, but a mousedown on the trigger leaves toggling to the trigger', () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    fireEvent.mouseDown(document.getElementById(ACCOUNT_TRIGGER_ID)!);
    expect(useShellStore.getState().accountMenuOpen).toBe(true);
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Outside' }));
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
  });

  it('Log out flags signingOut, resets the context and calls the auth service', async () => {
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    });
    useShellStore.getState().openAccountMenu();
    renderMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(useShellStore.getState().signingOut).toBe(true);
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
  });

  it('marks Log out busy while signing out and ignores a second click', async () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    const button = screen.getByRole('button', { name: 'Log out' });

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();

    // A disabled native button does not dispatch click to its handler — this is the
    // double-click protection, not a second guard in the handler itself.
    fireEvent.click(button);
    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
  });

  it('closes itself when the session ends', () => {
    useShellStore.getState().openAccountMenu();
    const { rerenderMenu } = renderMenu();
    authState.user = null;
    rerenderMenu();
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
  });

  it('marks the active destination with aria-current="page" using longest-prefix matching', async () => {
    nav.pathname = '/dashboard/orders';
    useShellStore.getState().openAccountMenu();
    renderMenu();

    await screen.findByRole('link', { name: 'Create a shop' });
    expect(screen.getByRole('link', { name: 'Orders' })).toHaveAttribute('aria-current', 'page');
    // '/dashboard' must not light up just because the pathname starts with it.
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('does not mark Dashboard current when the pathname is exactly /dashboard', async () => {
    nav.pathname = '/dashboard';
    useShellStore.getState().openAccountMenu();
    renderMenu();

    await screen.findByRole('link', { name: 'Create a shop' });
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  });

  it('moves focus between links with ArrowDown/ArrowUp/Home/End, wrapping at the ends', async () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    await screen.findByRole('link', { name: 'Create a shop' });
    const links = screen.getAllByRole('link');
    const last = links[links.length - 1];

    links[0].focus();
    expect(fireEvent.keyDown(links[0], { key: 'ArrowDown' })).toBe(false);
    expect(document.activeElement).toBe(links[1]);

    fireEvent.keyDown(links[1], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(links[0]);

    fireEvent.keyDown(links[0], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(last);

    fireEvent.keyDown(last, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(links[0]);

    fireEvent.keyDown(links[0], { key: 'End' });
    expect(document.activeElement).toBe(last);

    fireEvent.keyDown(last, { key: 'Home' });
    expect(document.activeElement).toBe(links[0]);
  });

  it('leaves arrow keys alone when focus is outside the link list (e.g. the ContextSwitcher listbox)', async () => {
    shopService.getShopsByMember.mockResolvedValue([SHOP]);
    useShellStore.getState().openAccountMenu();
    renderMenu();
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(2));
    const [memberOption, shopOption] = screen.getAllByRole('option');

    memberOption.focus();
    fireEvent.keyDown(memberOption, { key: 'ArrowDown' });
    // ContextSwitcher's own handler moves focus to the next option — the menu-list
    // handler must not also act on a keydown it doesn't own (it checks defaultPrevented).
    expect(document.activeElement).toBe(shopOption);
  });
});

describe('canAccessShopFeature', () => {
  it('is false outside shop context even if the permissions object claims full access', () => {
    expect(canAccessShopFeature(false, false, { listings: 'full' }, 'listings')).toBe(false);
  });

  it('is false while permissions are still pending even if they claim full access', () => {
    expect(canAccessShopFeature(true, true, { listings: 'full' }, 'listings')).toBe(false);
  });

  it('is true only once in shop context, resolved, with real access', () => {
    expect(canAccessShopFeature(true, false, { listings: 'full' }, 'listings')).toBe(true);
  });

  it('is false in shop context, resolved, without access', () => {
    expect(canAccessShopFeature(true, false, { listings: 'none' }, 'listings')).toBe(false);
  });
});
