/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useOrders } from '../use-orders';
import { useSellerOrders } from '../use-seller-orders';

const getOrders = vi.hoisted(() => vi.fn());
const getSellerOrders = vi.hoisted(() => vi.fn());

vi.mock('@/features/orders/services/order', () => ({ getOrders, getSellerOrders }));

function createHarness() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return { queryClient, Wrapper };
}

beforeEach(() => {
  cleanup();
  getOrders.mockReset();
  getSellerOrders.mockReset();
});

describe('useOrders', () => {
  it('fetches by default under ["orders"]', async () => {
    getOrders.mockResolvedValue([]);
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useOrders(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getOrders).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(['orders'])).toEqual([]);
  });

  it('does not fetch when enabled is false', () => {
    const { Wrapper } = createHarness();
    const { result } = renderHook(() => useOrders(false), { wrapper: Wrapper });
    expect(getOrders).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useSellerOrders', () => {
  it('fetches by default under ["orders", "seller", context, status]', async () => {
    getSellerOrders.mockResolvedValue([]);
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useSellerOrders('paid'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getSellerOrders).toHaveBeenCalledWith('paid');
    // Keyed by context, so a member's sales never stand in for a shop's (or the reverse).
    expect(queryClient.getQueryData(['orders', 'seller', 'member', 'paid'])).toEqual([]);
  });

  it('does not fetch when enabled is false', () => {
    const { Wrapper } = createHarness();
    const { result } = renderHook(() => useSellerOrders(undefined, false), { wrapper: Wrapper });
    expect(getSellerOrders).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });
});
