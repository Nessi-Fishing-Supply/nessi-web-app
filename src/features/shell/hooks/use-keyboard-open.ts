import { useSyncExternalStore } from 'react';
import { KEYBOARD_CLOSE_DEBOUNCE_MS, KEYBOARD_VIEWPORT_RATIO } from '@/features/shell/constants';

const IGNORED_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'range',
  'button',
  'submit',
  'reset',
  'file',
  'color',
]);
const BOTTOM_BAR_SELECTOR = '[data-shell-bottom-bar]';

let focusOpen = false;
let viewportOpen = false;
let snapshot = false;
let closeTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

/**
 * True for controls that summon the on-screen keyboard (text-like inputs, textareas,
 * contenteditable) unless they live inside the bottom bar itself.
 */
export function isTextLikeTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest(BOTTOM_BAR_SELECTOR)) return false;
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLInputElement) return !IGNORED_INPUT_TYPES.has(target.type);
  const editable = target.getAttribute('contenteditable');
  return editable !== null && editable !== 'false';
}

function publish() {
  const next = focusOpen || viewportOpen;
  if (next === snapshot) return;
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function clearCloseTimer() {
  if (closeTimer !== null) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
}

function handleFocusIn(event: FocusEvent) {
  if (!isTextLikeTarget(event.target)) return;
  clearCloseTimer();
  focusOpen = true;
  publish();
}

function handleFocusOut(event: FocusEvent) {
  if (!isTextLikeTarget(event.target)) return;
  clearCloseTimer();
  // Debounce so a focus hop between two fields never flashes the bar back in.
  closeTimer = setTimeout(() => {
    closeTimer = null;
    focusOpen = false;
    publish();
  }, KEYBOARD_CLOSE_DEBOUNCE_MS);
}

function handleViewportResize() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  viewportOpen = viewport.height < window.innerHeight * KEYBOARD_VIEWPORT_RATIO;
  publish();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.visualViewport?.addEventListener('resize', handleViewportResize);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    document.removeEventListener('focusin', handleFocusIn);
    document.removeEventListener('focusout', handleFocusOut);
    window.visualViewport?.removeEventListener('resize', handleViewportResize);
    clearCloseTimer();
    focusOpen = false;
    viewportOpen = false;
    snapshot = false;
  };
}

const getSnapshot = () => snapshot;
const getServerSnapshot = () => false;

/**
 * Whether the on-screen keyboard is (probably) open: focus on a text-like field outside the
 * bottom bar, or the visual viewport shrinking below KEYBOARD_VIEWPORT_RATIO of innerHeight
 * (the fallback for programmatic focus). Source of truth — shell-store only mirrors it.
 */
export function useKeyboardOpen(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
