import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useRecentlyViewed } from '../use-recently-viewed';
import { STORAGE_KEY } from '@/features/recently-viewed/utils/recently-viewed';
import type { RecentlyViewedItem } from '@/features/recently-viewed/types/recently-viewed';

// Mock auth — tests exercise the guest (unauthenticated) path
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({ user: null, isAuthenticated: false, isLoading: false }),
}));

// Mock Tanstack Query hooks — not exercised in guest path
vi.mock('../use-recently-viewed-query', () => ({
  useRecentlyViewedQuery: () => ({ data: undefined }),
  useClearRecentlyViewed: () => ({ mutate: vi.fn() }),
}));

beforeEach(() => {
  localStorage.clear();
});

describe('useRecentlyViewed', () => {
  it('add records a listing and updates items', () => {
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => result.current.add('listing-1'));
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].listingId).toBe('listing-1');
  });

  it('clear empties the list', () => {
    const items: RecentlyViewedItem[] = [
      { listingId: 'listing-1', viewedAt: '2024-01-01T00:00:00.000Z' },
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    const { result } = renderHook(() => useRecentlyViewed());
    act(() => result.current.clear());
    expect(result.current.items).toEqual([]);
  });
});
