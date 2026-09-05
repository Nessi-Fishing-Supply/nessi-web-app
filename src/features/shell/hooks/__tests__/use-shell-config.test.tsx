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
