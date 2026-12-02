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
    expect(screen.getByText(/contributor/i)).toBeInTheDocument();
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

  it('leaves non-shop routes alone', () => {
    pathname.value = '/dashboard/listings';
    perms.value = { permissions: NONE, role: null, isLoading: false, isPending: true };
    render(
      <ShopRouteGuard>
        <p>listings body</p>
      </ShopRouteGuard>,
    );
    expect(screen.getByText('listings body')).toBeInTheDocument();
  });
});
