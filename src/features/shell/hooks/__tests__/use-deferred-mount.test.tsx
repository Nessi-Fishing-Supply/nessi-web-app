/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { useDeferredMount, DEFERRED_MOUNT_TIMEOUT_MS } from '../use-deferred-mount';

beforeEach(() => {
  cleanup();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe('useDeferredMount', () => {
  it('waits for the browser to be idle before mounting a closed dialog', () => {
    const { result } = renderHook(() => useDeferredMount(false));
    expect(result.current).toBe(false);
    act(() => {
      vi.advanceTimersByTime(DEFERRED_MOUNT_TIMEOUT_MS);
    });
    expect(result.current).toBe(true);
  });

  it('mounts at once when the dialog is opened before then', () => {
    const { result, rerender } = renderHook(({ open }) => useDeferredMount(open), {
      initialProps: { open: false },
    });
    expect(result.current).toBe(false);
    rerender({ open: true });
    expect(result.current).toBe(true);
  });

  it('stays mounted once mounted, so a closing dialog can animate out', () => {
    const { result, rerender } = renderHook(({ open }) => useDeferredMount(open), {
      initialProps: { open: true },
    });
    rerender({ open: false });
    expect(result.current).toBe(true);
  });
});
