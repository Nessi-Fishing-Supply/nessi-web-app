/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import NavigationShowcase from '../navigation-showcase';

// Guest by default; CartIcon → useCartBadgeCount → useAuth
const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({
  pathname: '/dev/components',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

// @svgr/webpack only runs inside Next; Vitest would import the .svg as a URL string.
vi.mock('@/assets/logos/logo_full.svg', () => ({
  default: (props: Record<string, unknown>) => React.createElement('svg', props),
}));

function renderShowcase() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <NavigationShowcase />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
  // openGate reads matchMedia(LG_MEDIA_QUERY) inside the click handler; happy-dom has none.
  vi.stubGlobal(
    'matchMedia',
    vi
      .fn()
      .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
});

describe('NavigationShowcase', () => {
  it('renders the three TopBar variants as banner landmarks with a working detail back link', () => {
    renderShowcase();
    expect(screen.getAllByRole('banner')).toHaveLength(3);
    const back = screen.getByRole('link', { name: 'Back to Account' });
    expect(back).toHaveAttribute('href', '/dashboard');
    expect(screen.getByText('Orders')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Nessi — Home' }).length).toBeGreaterThanOrEqual(2);
  });

  it('renders the bottom pill and the lg text row from one TabItem[] fixture', () => {
    renderShowcase();
    // BottomTabBar + PrimaryNav (CSS toggles which one is visible per viewport)
    expect(screen.getAllByRole('navigation', { name: 'Primary' })).toHaveLength(2);
    // Home is in the pill only: on desktop the logo beside the row goes there.
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    // The Messages fixture carries a gate, so it is an honest button, and the dot folds into the name
    const inboxes = screen.getAllByRole('button', { name: 'Messages, 3 unread' });
    expect(inboxes).toHaveLength(2);
    inboxes.forEach((btn) => expect(btn).toHaveAttribute('aria-haspopup', 'dialog'));
    expect(screen.getAllByRole('button', { name: 'Sell Your Gear' }).length).toBeGreaterThanOrEqual(
      1,
    );
  });

  it('the Messages fixture opens the real guest gate with the tab destination', () => {
    renderShowcase();
    const [inbox] = screen.getAllByRole('button', { name: 'Messages, 3 unread' });
    fireEvent.click(inbox);
    const gate = useShellStore.getState().gate;
    expect(gate?.reason).toBe('inbox-guest');
    // Identity, never toMatchObject: returnFocusTo is a live DOM node, and structural equality
    // recurses through parentNode into the whole document and spins forever.
    expect(gate?.returnFocusTo).toBe(inbox);
    expect(gate?.continueWith).toEqual({ kind: 'href', href: '/dashboard/messages' });
  });

  it('the Sell FAB opens the sell gate with a sell continuation', () => {
    renderShowcase();
    const [fab] = screen.getAllByRole('button', { name: 'Sell Your Gear' });
    fireEvent.click(fab);
    expect(useShellStore.getState().gate).toMatchObject({
      reason: 'sell-guest',
      continueWith: { kind: 'sell' },
    });
  });

  it('preview buttons set the gate directly so the sheet can be seen at any width', () => {
    renderShowcase();
    const trigger = screen.getByRole('button', {
      name: 'Preview Sheet: Sign In to See Your Saved Gear',
    });
    fireEvent.click(trigger);
    const gate = useShellStore.getState().gate;
    expect(gate?.reason).toBe('saved-guest');
    expect(gate?.returnFocusTo).toBe(trigger);
    expect(gate?.continueWith).toBeNull();
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('renders the account trigger states as decorative swatches with visible captions', () => {
    renderShowcase();
    expect(screen.getByText('Guest')).toBeInTheDocument();
    expect(screen.getByText('Member')).toBeInTheDocument();
    expect(screen.getByText('Member · New Notifications')).toBeInTheDocument();
    expect(screen.getByText('Shop')).toBeInTheDocument();
    // decorative avatars drop role="img"; the live avatar in the brand preview keeps it
    expect(screen.queryByRole('img', { name: 'Dana Rivers' })).toBeNull();
    expect(screen.getByRole('img', { name: 'Kyle Holloway' })).toBeInTheDocument();
  });

  it('never renders a main landmark (the shell owns it)', () => {
    renderShowcase();
    expect(document.querySelector('main')).toBeNull();
  });

  it('duplicates no landmark or DOM id the live shell already owns', () => {
    renderShowcase();
    // SiteSearch promises exactly one role="search" at any breakpoint and hard-codes four ids,
    // so the brand bar shows a decorative stand-in instead of a second instance.
    expect(document.querySelectorAll('[role="search"]')).toHaveLength(0);
    for (const id of ['site-search', 'site-search-row', 'shell-account-trigger']) {
      expect(document.getElementById(id)).toBeNull();
    }
    // Sell rides in the TopBar actions, never inside nav[Primary] — same as AppShell.
    const rows = screen.getAllByRole('navigation', { name: 'Primary' });
    const desktopRow = rows.find((r) => !r.className.includes('pill'));
    expect(desktopRow?.querySelector('[aria-label="Sell Your Gear"]')).toBeNull();
  });
});
