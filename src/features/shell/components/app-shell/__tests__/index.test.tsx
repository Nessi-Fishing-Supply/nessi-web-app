/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import {
  BODY_CLASS_BOTTOM_BAR,
  BODY_CLASS_TOP_BAR,
  BODY_CLASS_TOP_BAR_DESKTOP,
  KEYBOARD_CLOSE_DEBOUNCE_MS,
} from '@/features/shell/constants';
import { MAIN_CONTENT_ID, SHELL_BOTTOM_PROBE_ID } from '@/features/shared/constants/dom-ids';
import AppShell from '../index';

const nav = vi.hoisted(() => ({ pathname: '/', push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

// Composition-only suite: every child has its own tests.
vi.mock('@/components/navigation/navbar', () => ({
  default: () => <div data-testid="navbar" />,
}));
vi.mock('@/components/navigation/onboarding-banner', () => ({ default: () => null }));
vi.mock('@/features/shell/components/session-effects', () => ({ default: () => null }));
vi.mock('@/features/shell/components/auth-query-listener', () => ({ default: () => null }));
vi.mock('@/features/shell/components/auth-modals', () => ({ default: () => null }));
vi.mock('@/features/shell/components/sell-entry-controller', () => ({ default: () => null }));
vi.mock('@/features/shell/components/context-sheet', () => ({
  default: () => <div data-testid="context-sheet" />,
}));
vi.mock('@/features/listings/components/search-overlay', () => ({
  default: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="search-overlay" /> : null,
}));

vi.mock('@/features/messaging/services/messaging', () => ({ getUnreadCount: vi.fn() }));
vi.mock('@/features/notifications/services/notifications', () => ({ getUnreadCount: vi.fn() }));
vi.mock('@/features/shops/services/shop', () => ({ getMyShopRole: vi.fn(), getShop: vi.fn() }));
vi.mock('@/features/members/services/member', () => ({ getMember: vi.fn() }));

function renderShell(children: ReactNode = <p>Page body</p>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AppShell>{children}</AppShell>
    </QueryClientProvider>,
  );
}

// dom-accessibility-api computes "" for the name of a directly `hidden` node (accname step 2A,
// "Hidden Not Referenced" — see bottom-tab-bar's own test), so `bar()` can't filter by name once
// the nav is hidden. There is exactly one `navigation` role in this tree, so role alone suffices.
const bar = () => screen.getByRole('navigation', { hidden: true });
const bodyHas = (cls: string) => document.body.classList.contains(cls);

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  nav.pathname = '/';
  authState.user = null;
  authState.isLoading = false;
  document.body.className = '';
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
  // Query-aware on purpose. Two different media queries reach this stub and they need opposite
  // answers: happy-dom's real matchMedia matches (min-width: 1024px), which would short-circuit
  // openGate, so that must be false; but the bottom bar is a touch surface and useKeyboardOpen only
  // treats focus as a keyboard when (pointer: coarse) matches, so that must be true.
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('pointer: coarse'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('AppShell', () => {
  it('renders exactly one main#main-content with tabIndex -1 wrapping the page', () => {
    renderShell(<p>Page body</p>);
    const mains = document.querySelectorAll('main');
    expect(mains).toHaveLength(1);
    expect(mains[0]).toHaveAttribute('id', MAIN_CONTENT_ID);
    expect(mains[0]).toHaveAttribute('tabindex', '-1');
    expect(mains[0]).toHaveTextContent('Page body');
  });

  it('orders skip link → header → main → bottom bar and renders the probe', () => {
    renderShell();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveAttribute('href', `#${MAIN_CONTENT_ID}`);
    const header = screen.getByTestId('navbar');
    const main = document.getElementById(MAIN_CONTENT_ID)!;
    const follows = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(skip, header)).toBe(true);
    expect(follows(header, main)).toBe(true);
    expect(follows(main, bar())).toBe(true);
    const probe = document.getElementById(SHELL_BOTTOM_PROBE_ID);
    expect(probe).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('button', { name: 'Sell your gear' })).toBeInTheDocument();
    expect(screen.getByTestId('context-sheet')).toBeInTheDocument();
  });

  it('toggles all three body classes and shows the bar on "/"', () => {
    renderShell();
    expect(bodyHas(BODY_CLASS_BOTTOM_BAR)).toBe(true);
    expect(bodyHas(BODY_CLASS_TOP_BAR)).toBe(true);
    expect(bodyHas(BODY_CLASS_TOP_BAR_DESKTOP)).toBe(true);
    expect(bar()).not.toHaveAttribute('hidden');
  });

  it('hides the bar and drops hasBottomBar/hasTopBar on a message thread', () => {
    nav.pathname = '/dashboard/messages/abc';
    renderShell();
    expect(bodyHas(BODY_CLASS_BOTTOM_BAR)).toBe(false);
    expect(bodyHas(BODY_CLASS_TOP_BAR)).toBe(false);
    expect(bodyHas(BODY_CLASS_TOP_BAR_DESKTOP)).toBe(true);
    expect(bar()).toHaveAttribute('hidden');
  });

  it('drops every body class on the create-listing wizard', () => {
    nav.pathname = '/dashboard/listings/new';
    renderShell();
    expect(bodyHas(BODY_CLASS_BOTTOM_BAR)).toBe(false);
    expect(bodyHas(BODY_CLASS_TOP_BAR)).toBe(false);
    expect(bodyHas(BODY_CLASS_TOP_BAR_DESKTOP)).toBe(false);
    expect(bar()).toHaveAttribute('hidden');
  });

  it('hides the bar while the keyboard is open but keeps hasBottomBar', () => {
    vi.useFakeTimers();
    renderShell(<input type="text" aria-label="Note" />);
    const field = screen.getByLabelText('Note');
    act(() => {
      fireEvent.focusIn(field);
    });
    expect(bar()).toHaveAttribute('hidden');
    expect(bodyHas(BODY_CLASS_BOTTOM_BAR)).toBe(true);
    expect(useShellStore.getState().keyboardOpen).toBe(true);
    act(() => {
      fireEvent.focusOut(field);
      vi.advanceTimersByTime(KEYBOARD_CLOSE_DEBOUNCE_MS);
    });
    expect(bar()).not.toHaveAttribute('hidden');
    expect(useShellStore.getState().keyboardOpen).toBe(false);
  });

  it('makes the bar inert while a shell overlay is open and renders the overlay once', async () => {
    renderShell();
    expect(bar()).not.toHaveAttribute('inert');
    act(() => useShellStore.getState().openSearch());
    await waitFor(() => expect(bar()).toHaveAttribute('inert'));
    expect(screen.getAllByTestId('search-overlay')).toHaveLength(1);
    act(() => useShellStore.getState().closeSearch());
    await waitFor(() => expect(bar()).not.toHaveAttribute('inert'));
    act(() => useShellStore.getState().openGate('inbox-guest'));
    await waitFor(() => expect(bar()).toHaveAttribute('inert'));
  });
});
