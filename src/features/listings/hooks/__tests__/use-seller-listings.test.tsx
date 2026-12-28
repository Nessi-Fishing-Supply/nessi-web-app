/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import { useSellerListings } from '../use-listings';

const getSellerListings = vi.hoisted(() => vi.fn());

vi.mock('@/features/listings/services/listing', () => ({ getSellerListings }));

function createHarness() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return { queryClient, Wrapper };
}

beforeEach(() => {
  cleanup();
  getSellerListings.mockReset();
  useContextStore.getState().reset();
});

describe('useSellerListings', () => {
  it('keys by the member context by default', async () => {
    getSellerListings.mockResolvedValue([]);
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useSellerListings(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queryClient.getQueryData(['listings', 'seller', 'member', undefined])).toEqual([]);
  });

  it('keys by the active shop in shop context', async () => {
    getSellerListings.mockResolvedValue([]);
    useContextStore.setState({ activeContext: { type: 'shop', shopId: 'shop-1' } });
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useSellerListings('active'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getSellerListings).toHaveBeenCalledWith('active');
    expect(queryClient.getQueryData(['listings', 'seller', 'shop:shop-1', 'active'])).toEqual([]);
  });

  it('does not fetch when enabled is false', () => {
    const { Wrapper } = createHarness();
    const { result } = renderHook(() => useSellerListings(undefined, false), { wrapper: Wrapper });
    expect(getSellerListings).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });
});
