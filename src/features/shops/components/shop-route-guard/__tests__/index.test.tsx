/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const push = vi.hoisted(() => vi.fn());
const pathname = vi.hoisted(() => ({ value: '/dashboard/shop/settings' }));
const perms = vi.hoisted(() => ({
  value: {
    permissions: {} as Record<string, string>,
    role: null as string | null,
    isLoading: false,
    isPending: true,
  },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.value,
  useRouter: () => ({ push, replace: push }),
}));
vi.mock('@/features/shops/hooks/use-shop-permissions', () => ({
  useShopPermissions: () => perms.value,
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

import ShopRouteGuard from '../index';
import useContextStore from '@/features/context/stores/context-store';

const NONE = {
  listings: 'none',
  pricing: 'none',
  orders: 'none',
  messaging: 'none',
  shop_settings: 'none',
  members: 'none',
};

beforeEach(() => {
  push.mockReset();
  pathname.value = '/dashboard/shop/settings';
  useContextStore.getState().switchToShop('shop-1', 'Ozark Bait & Barrel');
});
afterEach(() => {
  cleanup();
  useContextStore.getState().reset();
});

describe('ShopRouteGuard', () => {
  // Audit SS-S4: a hard load of Shop settings sent the owner to /dashboard because the guard
  // decided while the permission query had not answered yet.
  it('waits for permissions on a hard load instead of redirecting', () => {
    perms.value = { permissions: NONE, role: null, isLoading: false, isPending: true };
    render(
      <ShopRouteGuard>
        <p>settings body</p>
      </ShopRouteGuard>,
    );
    expect(push).not.toHaveBeenCalled();
    expect(screen.queryByText('settings body')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('shows the page once the owner’s permissions arrive', () => {
    perms.value = {
      permissions: { ...NONE, shop_settings: 'full', members: 'full' },
      role: 'owner',
      isLoading: false,
      isPending: false,
    };
    render(
      <ShopRouteGuard>
        <p>settings body</p>
      </ShopRouteGuard>,
    );
    expect(screen.getByText('settings body')).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it('explains, without redirecting, when the role cannot open the page', () => {
    perms.value = {
      permissions: { ...NONE, listings: 'full' },
      role: 'contributor',
      isLoading: false,
      isPending: false,
    };
    render(
      <ShopRouteGuard>
        <p>settings body</p>
      </ShopRouteGuard>,
    );
    expect(push).not.toHaveBeenCalled();
    expect(screen.queryByText('settings body')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/shop settings/i);
    expect(
      screen.getByText(
        "Your role in Ozark Bait & Barrel doesn't include shop settings. Ask the owner if you need it.",
      ),
    ).toBeInTheDocument();
  });

  it('asks a member acting as themselves to switch to a shop', () => {
    useContextStore.getState().switchToMember();
    render(
      <ShopRouteGuard>
        <p>settings body</p>
      </ShopRouteGuard>,
    );
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /switch to a shop/i })).toBeInTheDocument();
  });

  // verify-seller #3: a Contributor met error states and "No sales yet" on pages their role
  // does not include. Every such page says so, the same way.
  it.each([
    ['/dashboard/messages', 'Messages', 'messages'],
    ['/dashboard/messages/thread-1', 'Messages', 'messages'],
    ['/dashboard/sales', 'Sales', 'orders'],
    ['/dashboard/payouts', 'Payouts', 'orders and payouts'],
  ])('a Contributor on %s is told their role does not include it', (path, title, area) => {
    pathname.value = path;
    perms.value = {
      permissions: { ...NONE, listings: 'full' },
      role: 'contributor',
      isLoading: false,
      isPending: false,
    };
    render(
      <ShopRouteGuard>
        <p>page body</p>
      </ShopRouteGuard>,
    );
    expect(screen.queryByText('page body')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title);
    expect(
      screen.getByText(
        `Your role in Ozark Bait & Barrel doesn't include ${area}. Ask the owner if you need it.`,
      ),
    ).toBeInTheDocument();
  });

  it('opens Sales for a member acting as themselves', () => {
    useContextStore.getState().switchToMember();
    pathname.value = '/dashboard/sales';
    render(
      <ShopRouteGuard>
        <p>sales body</p>
      </ShopRouteGuard>,
    );
    expect(screen.getByText('sales body')).toBeInTheDocument();
  });

  it('leaves the member’s own pages alone', () => {
    pathname.value = '/dashboard/orders';
    perms.value = { permissions: NONE, role: null, isLoading: false, isPending: true };
    render(
      <ShopRouteGuard>
        <p>orders body</p>
      </ShopRouteGuard>,
    );
    expect(screen.getByText('orders body')).toBeInTheDocument();
  });
});
