/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { useKeyboardOpen } from '../use-keyboard-open';
import { KEYBOARD_VIEWPORT_RATIO } from '@/features/shell/constants';

/**
 * Drives window.visualViewport, which is the only signal this hook reads. Returns a
 * `resize` helper so a test can shrink the visual viewport the way an on-screen
 * keyboard does on iOS, where the layout viewport stays put.
 */
function stubVisualViewport(height: number) {
  const listeners = new Set<() => void>();
  const vv = {
    height,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  };
  vi.stubGlobal('visualViewport', vv);
  Object.defineProperty(window, 'visualViewport', {
    value: vv,
    configurable: true,
    writable: true,
  });
  return {
    resize(next: number) {
      vv.height = next;
      listeners.forEach((fn) => fn());
    },
  };
}

function textInput(): HTMLInputElement {
  const el = document.createElement('input');
  el.type = 'search';
  document.body.appendChild(el);
  return el;
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.body.innerHTML = '';
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true, writable: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useKeyboardOpen', () => {
  it('is false at rest', () => {
    stubVisualViewport(800);
    const { result } = renderHook(() => useKeyboardOpen());
    expect(result.current).toBe(false);
  });

  it('reports open when the visual viewport actually collapses', () => {
    const vv = stubVisualViewport(800);
    const { result } = renderHook(() => useKeyboardOpen());
    // Below the ratio — an iOS keyboard covering the bottom of the screen.
    act(() => vv.resize(800 * KEYBOARD_VIEWPORT_RATIO - 1));
    expect(result.current).toBe(true);
  });

  it('stays closed for a shrink too small to be a keyboard', () => {
    const vv = stubVisualViewport(800);
    const { result } = renderHook(() => useKeyboardOpen());
    // A URL bar or a scrollbar, not a keyboard.
    act(() => vv.resize(800 * KEYBOARD_VIEWPORT_RATIO + 1));
    expect(result.current).toBe(false);
  });

  it('clears again when the viewport comes back', () => {
    const vv = stubVisualViewport(800);
    const { result } = renderHook(() => useKeyboardOpen());
    act(() => vv.resize(400));
    expect(result.current).toBe(true);
    act(() => vv.resize(800));
    expect(result.current).toBe(false);
  });

  it('does NOT report open merely because a text field took focus', () => {
    // The regression this hook exists to not repeat. Focus used to be treated as a proxy for
    // "a keyboard is about to cover the bar", which hid the bottom pill the instant the user
    // clicked into search — twice reported by the owner, on desktop and then on mobile.
    // Nothing has actually covered anything until the visual viewport says so.
    const vv = stubVisualViewport(800);
    const { result } = renderHook(() => useKeyboardOpen());
    const field = textInput();

    act(() => {
      field.focus();
      field.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    });

    expect(result.current).toBe(false);

    // And it still reacts to the real signal afterwards.
    act(() => vv.resize(400));
    expect(result.current).toBe(true);
  });

  it('server snapshot is false, so the bar renders identically before hydration', () => {
    stubVisualViewport(800);
    const { result } = renderHook(() => useKeyboardOpen());
    expect(result.current).toBe(false);
  });
});
