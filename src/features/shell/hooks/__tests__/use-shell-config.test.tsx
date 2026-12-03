/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, cleanup } from '@testing-library/react';
import { useShellConfig } from '../use-shell-config';

const nav = vi.hoisted(() => ({ pathname: '/' as string | null }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  nav.pathname = '/';
});

describe('useShellConfig', () => {
  it('falls back to "/" when the pathname is null', () => {
    nav.pathname = null;
    const { result } = renderHook(() => useShellConfig());
    expect(result.current.activeTab).toBe('home');
  });

  it('re-resolves when the pathname changes', () => {
    const { result, rerender } = renderHook(() => useShellConfig());
    expect(result.current.activeTab).toBe('home');
    nav.pathname = '/search';
    rerender();
    expect(result.current.activeTab).toBe('browse');
  });
});

describe('useShellConfig on the 404 document', () => {
  it('reads the fixed not-found pathname, not the URL, so server and browser render the same shell', async () => {
    const { ShellPathnameProvider, NOT_FOUND_PATHNAME } =
      await import('@/features/shell/context/shell-pathname');
    // On the server Next reports "/_not-found" for an unmatched URL; the browser reports the URL.
    // A dashboard-looking URL would draw a "detail" top bar in the browser only (React #418).
    nav.pathname = '/dashboard/no-such-page';
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ShellPathnameProvider pathname={NOT_FOUND_PATHNAME}>{children}</ShellPathnameProvider>
    );
    const { result } = renderHook(() => useShellConfig(), { wrapper });
    expect(result.current.topBar).toBe('brand');
    expect(result.current.detailTitle).toBeUndefined();
  });
});
