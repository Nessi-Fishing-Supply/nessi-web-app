/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { useContextSwitch } from '../use-context-switch';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  useContextStore.getState().reset();
  authState.user = { id: 'user-1' };
  getMember.mockResolvedValue({ id: 'user-1', first_name: 'Ava', last_name: 'Stone' });
});

describe('useContextSwitch', () => {
  it('switches to a shop, stores its name and toasts "Now Acting as {shop}"', () => {
    const { result } = renderHook(() => useContextSwitch(), { wrapper: createWrapper() });
    act(() => result.current.switchToShop('shop-1', 'Reel Deals'));
    expect(useContextStore.getState().activeContext).toEqual({
      type: 'shop',
      shopId: 'shop-1',
      shopName: 'Reel Deals',
    });
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Now Acting as Reel Deals',
      description: 'Your context has been switched.',
    });
  });

  it('is a no-op when already acting as that shop', () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    const { result } = renderHook(() => useContextSwitch(), { wrapper: createWrapper() });
    act(() => result.current.switchToShop('shop-1', 'Reel Deals'));
    expect(showToast).not.toHaveBeenCalled();
  });

  it('switches back to the member and toasts the members-row name', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    // Observe the same ['members','user-1'] query in the same component as the hook so the
    // hook's internal useMember observer is guaranteed to hold the row when we act.
    const { result } = renderHook(
      () => ({ ctx: useContextSwitch(), member: useMember('user-1').data }),
      { wrapper: createWrapper() },
    );
    await waitFor(() => expect(result.current.member?.first_name).toBe('Ava'));
    expect(result.current.ctx.activeContext.type).toBe('shop');
    act(() => result.current.ctx.switchToMember());
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Now Acting as Ava Stone',
      description: 'Your context has been switched.',
    });
  });

  it('falls back to "Your Profile" when the member row has not loaded', () => {
    getMember.mockReturnValue(new Promise(() => {})); // never resolves
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    const { result } = renderHook(() => useContextSwitch(), { wrapper: createWrapper() });
    act(() => result.current.switchToMember());
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Now Acting as Your Profile',
      description: 'Your context has been switched.',
    });
  });

  it('is a no-op when already the member', () => {
    const { result } = renderHook(() => useContextSwitch(), { wrapper: createWrapper() });
    act(() => result.current.switchToMember());
    expect(showToast).not.toHaveBeenCalled();
  });
});
