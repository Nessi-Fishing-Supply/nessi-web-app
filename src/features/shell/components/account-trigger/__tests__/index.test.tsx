/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { ACCOUNT_MENU_ID, ACCOUNT_TRIGGER_ID } from '@/features/shell/constants';
import AccountTrigger from '../index';

const scss = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '../account-trigger.module.scss'),
  'utf8',
);

/**
 * Parses every top-level rule in the module into {selectors, body} pairs,
 * balancing braces so a nested `&:hover { … }` doesn't get mistaken for the
 * end of its parent rule.
 */
function parseTopLevelRules(): Array<{ selectors: string[]; body: string }> {
  const rules: Array<{ selectors: string[]; body: string }> = [];
  let depth = 0;
  let selectorStart = 0;
  let bodyStart = -1;
  for (let i = 0; i < scss.length; i++) {
    const char = scss[i];
    if (char === '{') {
      if (depth === 0) {
        // Strip block comments first — a comment sitting between two rules
        // (e.g. one holding an example like "(--min-touch-target, 44px)")
        // would otherwise get chopped up by the naive comma split below.
        const selectorText = scss
          .slice(selectorStart, i)
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .trim();
        bodyStart = i + 1;
        rules.push({
          selectors: selectorText.split(',').map((s) => s.trim()),
          body: '', // filled in on close
        });
      }
      depth++;
    } else if (char === '}') {
      depth--;
      if (depth === 0) {
        rules[rules.length - 1].body = scss.slice(bodyStart, i);
        selectorStart = i + 1;
      }
    }
  }
  return rules;
}

const topLevelRules = parseTopLevelRules();

const variablesDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../../styles/variables',
);

/** Resolves a `--token-name: 12px;` custom property to its numeric px value from
 * the real token file, so geometry assertions are computed from the same source
 * of truth the SCSS consumes rather than a hardcoded, driftable guess. */
function tokenPx(file: string, name: string): number {
  const content = readFileSync(path.join(variablesDir, file), 'utf8');
  const match = content.match(new RegExp(`--${name}:\\s*(\\d+(?:\\.\\d+)?)px`));
  if (!match) throw new Error(`--${name} not found in ${file}`);
  return Number(match[1]);
}

/** Concatenates the bodies of every top-level rule whose selector list includes `selector` exactly. */
function block(selector: string): string {
  return topLevelRules
    .filter((rule) => rule.selectors.includes(selector))
    .map((rule) => rule.body)
    .join('\n');
}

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
    const button = screen.getByRole('button', { name: 'Sign in' });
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
    expect(screen.getByRole('dialog', { name: 'Account' })).toBeInTheDocument();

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

  it('sizes the not-ready placeholder to --min-touch-target so identity resolving does not shift the bar', () => {
    const placeholderBlock = block('.placeholder');
    expect(placeholderBlock).toMatch(/width:\s*var\(--min-touch-target\)/);
    expect(placeholderBlock).toMatch(/height:\s*var\(--min-touch-target\)/);
    expect(placeholderBlock).not.toContain('--spacing-800');
  });

  it('suppresses the resting parchment .ring while the member controls are :focus-visible, so focus reads as one ring instead of two of the same colour 2px apart', () => {
    const belowLgBlock = block('.belowLg');
    const lgUpBlock = block('.lgUp');
    // Each control's own focus-visible rule (or a paired selector reachable from it)
    // must zero out the sibling .ring box-shadow while focused.
    const suppressesRing = (selector: string) => {
      const re = new RegExp(
        `${selector.replace('.', '\\.')}:focus-visible[^{]*\\.ring\\s*{[^}]*box-shadow:\\s*none`,
      );
      return re.test(scss);
    };
    expect(belowLgBlock).toContain(':focus-visible');
    expect(lgUpBlock).toContain(':focus-visible');
    expect(suppressesRing('.belowLg')).toBe(true);
    expect(suppressesRing('.lgUp')).toBe(true);
  });

  it('gives .guest a hover/active fill, matching the parity SearchPill and ContextSwitcher already have on the same bar (it has no ring to occlude it)', () => {
    const rule = block('.guest');
    expect(rule).toMatch(/&:hover\s*{[^}]*background/);
    expect(rule).toMatch(/&:active\s*{[^}]*background/);
  });

  it('paints .belowLg/.lgUp hover and active OUTSIDE both the 44px member ring and the 46px shop outline, not as a fill underneath them', () => {
    // Real geometry, resolved from the actual token files and component
    // sizes — not "a hover rule exists somewhere in the source".
    const buttonDiameter = tokenPx('heights.scss', 'min-touch-target'); // 44
    const avatarDiameter = 40; // Avatar's `md` size: SIZE_PX.md in avatar/index.tsx
    const ringSpread = 2; // this file's own `.ring` box-shadow spread, below
    const shopOutlineWidth = 2; // avatar.module.scss `.shop` outline width
    const shopOutlineOffset = 1; // avatar.module.scss `.shop` outline-offset

    const buttonRadius = buttonDiameter / 2;
    const avatarRadius = avatarDiameter / 2;
    // The member .ring's outer edge sits exactly flush with the button's own
    // edge (avatarRadius + ringSpread === buttonRadius): 20 + 2 === 22.
    const ringOuterRadius = avatarRadius + ringSpread;
    expect(ringOuterRadius).toBe(buttonRadius);
    // The shop outline overshoots the button's edge by 1px: 20 + 1 + 2 === 23.
    const shopOuterRadius = avatarRadius + shopOutlineOffset + shopOutlineWidth;
    expect(shopOuterRadius).toBeGreaterThan(buttonRadius);

    for (const selector of ['.belowLg', '.lgUp']) {
      const rule = block(selector);
      for (const pseudo of ['&:hover', '&:active']) {
        const ruleMatch = rule.match(new RegExp(`${pseudo.replace(/[&:]/g, '\\$&')}\\s*{([^}]*)}`));
        expect(ruleMatch, `${selector} ${pseudo} rule`).not.toBeNull();
        const body = ruleMatch![1];
        // A background here would be painted UNDER the child avatar's own box
        // (ring or shop outline) and so would never be visible — the fix must
        // not be a background on this element.
        expect(body, `${selector} ${pseudo} must not rely on a background`).not.toMatch(
          /background:/,
        );
        const shadowMatch = body.match(/box-shadow:\s*0 0 0 var\(--(spacing-\d+)\)/);
        expect(shadowMatch, `${selector} ${pseudo} must set an outer box-shadow`).not.toBeNull();
        const spread = tokenPx('spacing.scss', shadowMatch![1]);
        const outerRadius = buttonRadius + spread;
        expect(outerRadius, `${selector} ${pseudo} must clear the member ring`).toBeGreaterThan(
          ringOuterRadius,
        );
        expect(outerRadius, `${selector} ${pseudo} must clear the shop outline`).toBeGreaterThan(
          shopOuterRadius,
        );
      }
    }
  });
});
