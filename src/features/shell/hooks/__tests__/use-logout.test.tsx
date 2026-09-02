import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { useLogout } from '../use-logout';

const logout = vi.hoisted(() => vi.fn());
vi.mock('@/features/auth/services/auth', () => ({ logout }));

let originalLocation: Location;

beforeEach(() => {
  vi.clearAllMocks();
  useShellStore.getState().reset();
  useContextStore.getState().reset();
  originalLocation = window.location;
  // happy-dom would try to navigate on href assignment; a plain object records it instead
  Object.defineProperty(window, 'location', {
    value: { href: 'http://localhost/dashboard/account' },
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  Object.defineProperty(window, 'location', {
    value: originalLocation,
    writable: true,
    configurable: true,
  });
});

describe('useLogout', () => {
  it('sets signingOut, resets context, signs out, then redirects to / by default', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    const seenAtLogout: { signingOut?: boolean; context?: string } = {};
    logout.mockImplementation(async () => {
      seenAtLogout.signingOut = useShellStore.getState().signingOut;
      seenAtLogout.context = useContextStore.getState().activeContext.type;
    });

    const { result } = renderHook(() => useLogout());
    await act(async () => {
      await result.current();
    });

    expect(logout).toHaveBeenCalledTimes(1);
    expect(seenAtLogout).toEqual({ signingOut: true, context: 'member' });
    expect(window.location.href).toBe('/');
    expect(useShellStore.getState().signingOut).toBe(true);
  });

  it('redirects to the given path', async () => {
    logout.mockResolvedValue(undefined);
    const { result } = renderHook(() => useLogout('/?account_deleted=true'));
    await act(async () => {
      await result.current();
    });
    expect(window.location.href).toBe('/?account_deleted=true');
  });

  it('swallows a failed logout, clears signingOut and stays on the page', async () => {
    logout.mockRejectedValue(new Error('network'));
    const { result } = renderHook(() => useLogout());
    await expect(
      act(async () => {
        await result.current();
      }),
    ).resolves.toBeUndefined();
    expect(useShellStore.getState().signingOut).toBe(false);
    expect(window.location.href).toBe('http://localhost/dashboard/account');
  });

  it('returns a stable callback for the same redirect', () => {
    const { result, rerender } = renderHook(() => useLogout('/'));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
