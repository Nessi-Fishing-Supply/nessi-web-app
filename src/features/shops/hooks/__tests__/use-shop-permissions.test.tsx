/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useShopPermissions } from '../use-shop-permissions';

const getMyShopRole = vi.hoisted(() => vi.fn());

vi.mock('@/features/shops/services/shop', () => ({ getMyShopRole }));

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

const editorRow = {
  shop_roles: {
    name: 'Editor',
    slug: 'editor',
    permissions: {
      listings: 'full',
      pricing: 'view',
      orders: 'none',
      messaging: 'view',
      shop_settings: 'none',
      members: 'none',
    },
  },
};

beforeEach(() => {
  cleanup();
  getMyShopRole.mockReset();
});

describe('useShopPermissions', () => {
  it('is pending before the role resolves and exposes the all-none defaults meanwhile', () => {
    getMyShopRole.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useShopPermissions('shop-1'), { wrapper: createWrapper() });
    expect(result.current.isPending).toBe(true);
    expect(result.current.permissions.messaging).toBe('none');
    expect(result.current.role).toBeNull();
  });

  it('stops pending once the role resolves and maps its permissions', async () => {
    getMyShopRole.mockResolvedValue(editorRow);
    const { result } = renderHook(() => useShopPermissions('shop-1'), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.role).toBe('editor');
    expect(result.current.permissions.listings).toBe('full');
  });

  it('stops pending when the member has no role (null data) and keeps the defaults', async () => {
    getMyShopRole.mockResolvedValue(null);
    const { result } = renderHook(() => useShopPermissions('shop-1'), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.role).toBeNull();
    expect(result.current.permissions.listings).toBe('none');
  });

  it('is never pending without a shopId and never fetches', () => {
    const { result } = renderHook(() => useShopPermissions(''), { wrapper: createWrapper() });
    expect(result.current.isPending).toBe(false);
    expect(getMyShopRole).not.toHaveBeenCalled();
  });

  it('stops pending when the request errors', async () => {
    getMyShopRole.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useShopPermissions('shop-1'), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.permissions.listings).toBe('none');
  });
});
