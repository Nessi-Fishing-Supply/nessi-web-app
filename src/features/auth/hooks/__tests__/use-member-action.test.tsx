import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { useMemberAction, MEMBER_ACTION_BUSY_DELAY_MS } from '../use-member-action';

const authState = vi.hoisted(() => ({
  user: null as { id: string } | null,
  isLoading: true,
}));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

function handlers() {
  return { member: vi.fn(), guest: vi.fn() };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = true;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useMemberAction', () => {
  it('runs a signed-in member action immediately once the session is known', () => {
    authState.isLoading = false;
    authState.user = { id: 'u-1' };
    const { result } = renderHook(() => useMemberAction());
    const h = handlers();
    act(() => result.current.run(h));
    expect(h.member).toHaveBeenCalledTimes(1);
    expect(h.member).toHaveBeenCalledWith('u-1', { deferred: false });
    expect(h.guest).not.toHaveBeenCalled();
  });

  it('opens the gate immediately for a known guest', () => {
    authState.isLoading = false;
    const { result } = renderHook(() => useMemberAction());
    const h = handlers();
    act(() => result.current.run(h));
    expect(h.guest).toHaveBeenCalledTimes(1);
    expect(h.member).not.toHaveBeenCalled();
  });

  it('while resolving, waits; a session that resolves signed in runs the action and never gates', () => {
    const { result, rerender } = renderHook(() => useMemberAction());
    const h = handlers();
    act(() => result.current.run(h));
    expect(h.member).not.toHaveBeenCalled();
    expect(h.guest).not.toHaveBeenCalled();

    authState.isLoading = false;
    authState.user = { id: 'u-2' };
    rerender();

    expect(h.member).toHaveBeenCalledTimes(1);
    expect(h.member).toHaveBeenCalledWith('u-2', { deferred: true });
    expect(h.guest).not.toHaveBeenCalled();

    // A later render does not run it again.
    rerender();
    expect(h.member).toHaveBeenCalledTimes(1);
  });

  it('while resolving, a session that resolves as a guest opens the gate exactly once', () => {
    const { result, rerender } = renderHook(() => useMemberAction());
    const h = handlers();
    act(() => result.current.run(h));

    authState.isLoading = false;
    rerender();
    rerender();

    expect(h.guest).toHaveBeenCalledTimes(1);
    expect(h.member).not.toHaveBeenCalled();
  });

  it('a second tap while resolving replaces the first (the action runs once)', () => {
    const { result, rerender } = renderHook(() => useMemberAction());
    const first = handlers();
    const second = handlers();
    act(() => result.current.run(first));
    act(() => result.current.run(second));

    authState.isLoading = false;
    authState.user = { id: 'u-3' };
    rerender();

    expect(first.member).not.toHaveBeenCalled();
    expect(second.member).toHaveBeenCalledTimes(1);
  });

  it('is busy only once the wait outlasts a moment, and not after it resolves', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(() => useMemberAction());
    expect(result.current.busy).toBe(false);

    act(() => result.current.run(handlers()));
    expect(result.current.busy).toBe(false);

    act(() => vi.advanceTimersByTime(MEMBER_ACTION_BUSY_DELAY_MS));
    expect(result.current.busy).toBe(true);

    authState.isLoading = false;
    authState.user = { id: 'u-4' };
    rerender();
    expect(result.current.busy).toBe(false);
  });

  it('drops a pending action when the component unmounts', () => {
    const { result, unmount } = renderHook(() => useMemberAction());
    const h = handlers();
    act(() => result.current.run(h));
    unmount();
    authState.isLoading = false;
    authState.user = { id: 'u-5' };
    expect(h.member).not.toHaveBeenCalled();
    expect(h.guest).not.toHaveBeenCalled();
  });
});
