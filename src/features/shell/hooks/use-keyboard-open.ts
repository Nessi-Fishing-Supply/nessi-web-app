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
const COARSE_POINTER_QUERY = '(pointer: coarse)';

/**
 * Whether focusing a field on this device actually raises an on-screen keyboard.
 *
 * The focus heuristic below is a proxy for "the keyboard is about to cover the bottom of the
 * screen". That is only true on touch devices. On a desktop browser at a narrow width — a
 * responsive-mode window, a split screen, a small laptop — focusing a text field raises nothing,
 * so hiding the bottom bar just makes it vanish the moment the user clicks the search field.
 * Checked live rather than cached: a hybrid device can switch between touch and trackpad.
 */
function hasOnScreenKeyboard(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(COARSE_POINTER_QUERY).matches;
}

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
  if (!hasOnScreenKeyboard()) return;
  if (!isTextLikeTarget(event.target)) return;
  clearCloseTimer();
  focusOpen = true;
  publish();
}

function handleFocusOut(event: FocusEvent) {
  // Deliberately not gated on hasOnScreenKeyboard(): if focusOpen was set while the pointer was
  // coarse, blurring must still clear it even if the device has since switched to a fine pointer.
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
 * Whether the on-screen keyboard is (probably) open: on a coarse-pointer device, focus on a
 * text-like field outside the bottom bar; or, on any device, the visual viewport shrinking below
 * KEYBOARD_VIEWPORT_RATIO of innerHeight (a direct measurement, so it needs no pointer check).
 * Source of truth — shell-store only mirrors it.
 */
export function useKeyboardOpen(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
