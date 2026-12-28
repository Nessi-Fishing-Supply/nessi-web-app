import { useSyncExternalStore } from 'react';
import { KEYBOARD_VIEWPORT_RATIO } from '@/features/shell/constants';

let viewportOpen = false;
let snapshot = false;
const listeners = new Set<() => void>();

function publish() {
  const next = viewportOpen;
  if (next === snapshot) return;
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function handleViewportResize() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  viewportOpen = viewport.height < window.innerHeight * KEYBOARD_VIEWPORT_RATIO;
  publish();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    window.visualViewport?.addEventListener('resize', handleViewportResize);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.visualViewport?.removeEventListener('resize', handleViewportResize);
    viewportOpen = false;
    snapshot = false;
  };
}

const getSnapshot = () => snapshot;
const getServerSnapshot = () => false;

/**
 * Whether the on-screen keyboard is actually covering the bottom of the screen — measured
 * from `visualViewport`, never inferred from focus.
 *
 * This used to also treat "a text field has focus on a coarse pointer" as keyboard-open.
 * That proxy cost two owner reports: first the bottom pill vanished the moment you clicked
 * the desktop search field, and then — after that was gated to touch — it still vanished
 * when the TopBar search opened on a phone, where nothing had actually covered the bar yet.
 * The owner's ruling is that the pill stays put; the proxy is gone.
 *
 * Only the direct measurement remains, and it is the one that was always correct. On iOS the
 * layout viewport does not shrink when the keyboard appears, so a fixed bottom bar would sit
 * behind it — `visualViewport.height` collapsing past KEYBOARD_VIEWPORT_RATIO catches that.
 * On Android the layout viewport itself shrinks, so the bar rides up above the keyboard on
 * its own and there is nothing to detect.
 */
export function useKeyboardOpen(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
