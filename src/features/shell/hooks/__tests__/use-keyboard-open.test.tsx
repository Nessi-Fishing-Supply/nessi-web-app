/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, fireEvent, cleanup } from '@testing-library/react';
import { useKeyboardOpen, isTextLikeTarget } from '../use-keyboard-open';
import { KEYBOARD_CLOSE_DEBOUNCE_MS } from '@/features/shell/constants';

function input(type: string): HTMLInputElement {
  const el = document.createElement('input');
  el.type = type;
  document.body.appendChild(el);
  return el;
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useFakeTimers();
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.useRealTimers();
});

describe('isTextLikeTarget', () => {
  it('accepts text inputs, textareas and contenteditable elements', () => {
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    expect(isTextLikeTarget(input('text'))).toBe(true);
    expect(isTextLikeTarget(input('search'))).toBe(true);
    expect(isTextLikeTarget(document.createElement('textarea'))).toBe(true);
    expect(isTextLikeTarget(editable)).toBe(true);
  });

  it('ignores non-text inputs, plain elements, null and fields inside the bottom bar', () => {
    const bar = document.createElement('nav');
    bar.setAttribute('data-shell-bottom-bar', '');
    const barInput = document.createElement('input');
    barInput.type = 'text';
    bar.appendChild(barInput);
    expect(isTextLikeTarget(input('checkbox'))).toBe(false);
    expect(isTextLikeTarget(input('submit'))).toBe(false);
    expect(isTextLikeTarget(document.createElement('button'))).toBe(false);
    expect(isTextLikeTarget(barInput)).toBe(false);
    expect(isTextLikeTarget(null)).toBe(false);
  });
});

describe('useKeyboardOpen', () => {
  it('is false until a text-like field receives focus', () => {
    const { result } = renderHook(() => useKeyboardOpen());
    expect(result.current).toBe(false);
  });

  it('turns true on focusin of a text input and false 150ms after focusout', () => {
    const field = input('text');
    const { result } = renderHook(() => useKeyboardOpen());
    act(() => {
      fireEvent.focusIn(field);
    });
    expect(result.current).toBe(true);
    act(() => {
      fireEvent.focusOut(field);
    });
    expect(result.current).toBe(true);
    act(() => {
      vi.advanceTimersByTime(KEYBOARD_CLOSE_DEBOUNCE_MS - 1);
    });
    expect(result.current).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe(false);
  });

  it('cancels the pending close when focus moves straight to another text field', () => {
    const a = input('text');
    const b = document.createElement('textarea');
    document.body.appendChild(b);
    const { result } = renderHook(() => useKeyboardOpen());
    act(() => {
      fireEvent.focusIn(a);
      fireEvent.focusOut(a);
      fireEvent.focusIn(b);
    });
    act(() => {
      vi.advanceTimersByTime(KEYBOARD_CLOSE_DEBOUNCE_MS);
    });
    expect(result.current).toBe(true);
  });

  it('ignores checkbox focus', () => {
    const checkbox = input('checkbox');
    const { result } = renderHook(() => useKeyboardOpen());
    act(() => {
      fireEvent.focusIn(checkbox);
    });
    expect(result.current).toBe(false);
  });

  it('falls back to the visualViewport height ratio', () => {
    const viewport = Object.assign(new EventTarget(), { height: 800 });
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    const { result } = renderHook(() => useKeyboardOpen());
    act(() => {
      viewport.height = 300;
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(result.current).toBe(true);
    act(() => {
      viewport.height = 800;
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(result.current).toBe(false);
    Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
  });
});
