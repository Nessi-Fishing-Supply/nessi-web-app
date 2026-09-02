/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useMediaQuery, LG_MEDIA_QUERY } from '../use-media-query';

type Listener = () => void;

function stubMatchMedia(initialMatches: boolean) {
  const listeners = new Set<Listener>();
  const mql = {
    matches: initialMatches,
    addEventListener: vi.fn((_type: string, cb: Listener) => listeners.add(cb)),
    removeEventListener: vi.fn((_type: string, cb: Listener) => listeners.delete(cb)),
  };
  const matchMedia = vi.fn(() => mql);
  vi.stubGlobal('matchMedia', matchMedia);
  return {
    matchMedia,
    mql,
    setMatches(next: boolean) {
      mql.matches = next;
      listeners.forEach((cb) => cb());
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useMediaQuery', () => {
  it('exports the lg breakpoint used by the shell', () => {
    expect(LG_MEDIA_QUERY).toBe('(min-width: 1024px)');
  });

  it('reports the current match for the query', () => {
    const { matchMedia } = stubMatchMedia(true);
    const { result } = renderHook(() => useMediaQuery(LG_MEDIA_QUERY));
    expect(result.current).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith(LG_MEDIA_QUERY);
  });

  it('re-renders when the media query changes', () => {
    const stub = stubMatchMedia(false);
    const { result } = renderHook(() => useMediaQuery(LG_MEDIA_QUERY));
    expect(result.current).toBe(false);
    act(() => stub.setMatches(true));
    expect(result.current).toBe(true);
  });

  it('removes its change listener on unmount', () => {
    const { mql } = stubMatchMedia(false);
    const { unmount } = renderHook(() => useMediaQuery(LG_MEDIA_QUERY));
    unmount();
    expect(mql.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });
});
