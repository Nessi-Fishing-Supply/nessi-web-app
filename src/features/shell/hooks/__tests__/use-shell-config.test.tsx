/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, cleanup } from '@testing-library/react';
import { useShellConfig } from '../use-shell-config';
import { getShellConfig } from '@/features/shell/config/routes';

const nav = vi.hoisted(() => ({ pathname: '/' as string | null }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  nav.pathname = '/';
});

describe('useShellConfig', () => {
  it('resolves the registry row for the current pathname', () => {
    nav.pathname = '/dashboard/messages/abc';
    const { result } = renderHook(() => useShellConfig());
    expect(result.current).toEqual(getShellConfig('/dashboard/messages/abc'));
    expect(result.current.bottomBar).toBe(false);
    expect(result.current.topBar).toBe('none');
    expect(result.current.topBarDesktop).toBe('brand');
  });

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
