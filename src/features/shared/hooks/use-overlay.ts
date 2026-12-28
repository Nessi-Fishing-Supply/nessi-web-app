import { useEffect, useId, useRef, useSyncExternalStore, type RefObject } from 'react';
import { MODAL_ROOT_ID } from '@/features/shared/constants/dom-ids';
import { restoreFocus } from '@/features/shared/utils/focus';
import { useIsMounted } from './use-is-mounted';

/**
 * Everything a dialog surface treats as tabbable. Kept here as the single definition — seven
 * overlays each carried a byte-identical copy of this string before `useOverlay` existed.
 *
 * The `:not([disabled])` clauses are load-bearing, not tidiness. Without them the trap's
 * `lastElement` could be an element the browser refuses to focus, so `document.activeElement`
 * never equals it, the wrap-around below never fires, and Tab walks straight out of an
 * `aria-modal` dialog. `ship-modal` reproduced this exactly: its submit button is the last node
 * and renders `disabled` until both fields are filled (`ship-modal/index.tsx:51,108`).
 * `input[type="hidden"]` is excluded for the mirror-image reason — it would silently become
 * `firstElement` and swallow the focus a Shift+Tab wrap sends it.
 */
export const OVERLAY_FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), ' +
  'select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Every open overlay, innermost last. Escape and the outside-mousedown dismiss are global
 * listeners, so without this stack EVERY open overlay answers EVERY event: a ConfirmationDialog
 * opened from inside a SlidePanel would see a click on its own Confirm button as "outside" the
 * panel and close the panel out from under itself. Only the topmost overlay reacts.
 */
const overlayStack: string[] = [];

/** Subscribers told when an overlay opens or closes (the toast stack holds toasts meanwhile). */
const overlayListeners = new Set<() => void>();

function notifyOverlayListeners() {
  overlayListeners.forEach((listener) => listener());
}

function subscribeToOverlays(listener: () => void) {
  overlayListeners.add(listener);
  return () => {
    overlayListeners.delete(listener);
  };
}

/**
 * Whether any dialog surface built on `useOverlay` (Modal, BottomSheet, SlidePanel,
 * ConfirmationDialog, PhotoViewer) is open. The toast stack reads it so a toast never lands on a
 * dialog's controls: non-urgent toasts wait until the dialog closes.
 */
export function useIsOverlayOpen(): boolean {
  return useSyncExternalStore(
    subscribeToOverlays,
    () => overlayStack.length > 0,
    () => false,
  );
}

/**
 * How many overlays currently want page scroll frozen. A naive set/unset breaks on nesting: the
 * inner overlay's cleanup would release the lock while the outer one is still open.
 */
let scrollLockCount = 0;

/**
 * Freeze the page behind an overlay. The lock goes on the ROOT element, never on `body`.
 *
 * `globals.scss` sets `overflow-x: clip` on `html`, and a root whose overflow is not `visible`
 * keeps `body`'s overflow for `body` instead of handing it to the viewport. So `overflow: hidden`
 * on `body` locked nothing (the viewport still scrolled by wheel, touch and keyboard) and turned
 * `body` into a scroll container of its own: every `position: sticky` descendant (the TopBar,
 * the SideNav, the filter rail) then stuck to the body's box, which is as tall as the document,
 * and left the screen by exactly the scroll offset. Restoring focus to an opener in the bar then
 * scrolled the page to the top to reach it. The root's overflow always applies to the viewport:
 * `hidden` there stops user scrolling, keeps the scroll offset, and creates no new container.
 *
 * Where scrollbars take up room (Windows, macOS set to always show them) hiding the page's
 * scrollbar widens the layout, which would shift the page sideways. The width that hiding it
 * freed is measured and given back as padding on the root for as long as the lock lasts, so the
 * page behind stays put. Overlay scrollbars and pages too short to scroll free nothing.
 */
function lockPageScroll() {
  scrollLockCount += 1;
  if (scrollLockCount > 1) return;
  const root = document.documentElement;
  const widthBefore = root.clientWidth;
  root.style.overflowY = 'hidden';
  const freed = root.clientWidth - widthBefore;
  if (freed > 0) root.style.paddingRight = `${freed}px`;
}

/** Release one lock; the page scrolls again only when the last open overlay lets go. */
function unlockPageScroll() {
  scrollLockCount = Math.max(0, scrollLockCount - 1);
  if (scrollLockCount > 0) return;
  const root = document.documentElement;
  root.style.overflowY = '';
  root.style.paddingRight = '';
}

/**
 * Hand focus back without moving the page. `html` carries a `scroll-padding-top` the height of
 * the sticky TopBar (globals.scss), so the browser counts a control INSIDE the bar as hidden
 * under that padding and scrolls the document to "reveal" it when script focuses it: closing a
 * dialog opened from the bar moved a page at 600px to 150px. An opener that is already on screen
 * needs no scrolling, so the offset is put back; one that is off screen is still scrolled to.
 */
function restoreFocusInPlace(target: HTMLElement | null) {
  const { scrollX, scrollY, innerWidth, innerHeight } = window;
  const box = target?.isConnected ? target.getBoundingClientRect() : null;
  const onScreen =
    !!box && box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth;
  restoreFocus(target);
  if (!onScreen || document.activeElement !== target) return;
  if (window.scrollX !== scrollX || window.scrollY !== scrollY) {
    window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
  }
}

export interface UseOverlayOptions {
  /** Whether the overlay is currently open. Every behavior below is inert while this is false. */
  isOpen: boolean;
  /** Called on Escape and on an outside mousedown. Should flip `isOpen` to false. */
  onClose: () => void;
  /** Dismiss when a mousedown lands outside the container (the scrim, or anything behind it). */
  dismissOnScrim?: boolean;
  /** Dismiss on Escape. The Tab trap stays active either way. */
  closeOnEscape?: boolean;
  /** Freeze page scroll while open (on the root element; see `lockPageScroll`). */
  lockScroll?: boolean;
  /**
   * Element to focus when the overlay closes; defaults to whatever was focused when it opened.
   * Snapshotted while open, so a caller may clear it in the same commit that closes the overlay.
   */
  returnFocusTo?: HTMLElement | null;
}

export interface UseOverlayResult<T extends HTMLElement> {
  /** Attach to the dialog surface — the focus trap and the outside-click test both read it. */
  containerRef: RefObject<T | null>;
  /** The `#modal-root` node, or `null` before mount and when the root is absent. */
  portalTarget: HTMLElement | null;
  /** `false` on the server and during hydration, `true` afterwards. */
  mounted: boolean;
}

/**
 * The shared overlay behavior every dialog surface needs: capture the opener, move focus in, trap
 * Tab, close on Escape, close on an outside mousedown, lock page scroll, and resolve the portal
 * target safely.
 *
 * `portalTarget` is deliberately `null` rather than a cast when `#modal-root` is missing — callers
 * must bail out (`if (!portalTarget) return null`) instead of handing `createPortal` an undefined
 * container, which throws.
 */
export function useOverlay<T extends HTMLElement = HTMLDivElement>({
  isOpen,
  onClose,
  dismissOnScrim = true,
  closeOnEscape = true,
  lockScroll = true,
  returnFocusTo,
}: UseOverlayOptions): UseOverlayResult<T> {
  const containerRef = useRef<T | null>(null);
  const overlayId = useId();
  const triggerRef = useRef<HTMLElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const onCloseRef = useRef(onClose);

  // Keep the latest callback without re-subscribing the listeners on every parent render, so an
  // inline arrow passed as onClose does not detach and reattach the keydown handler each commit.
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Join the overlay stack while open. This effect is declared before the keydown and mousedown
  // effects on purpose: React runs effects in declaration order, so this overlay is on the stack
  // before either listener can fire for it.
  useEffect(() => {
    if (!isOpen) return;
    overlayStack.push(overlayId);
    notifyOverlayListeners();
    return () => {
      const index = overlayStack.lastIndexOf(overlayId);
      if (index !== -1) overlayStack.splice(index, 1);
      notifyOverlayListeners();
    };
  }, [isOpen, overlayId]);

  // Snapshot the explicit return target while the overlay is open. Callers often clear it in the
  // same commit that closes the dialog (the auth-modal store's close() nulls modal and
  // returnFocusTo together), so reading the prop at restore time would always see null.
  useEffect(() => {
    if (isOpen) returnFocusRef.current = returnFocusTo ?? null;
  }, [isOpen, returnFocusTo]);

  // Tells the restore cleanup below whether it is running because the component is unmounting.
  // Declared first so that, on unmount, React runs this cleanup before the restore cleanup.
  const unmountingRef = useRef(false);
  useEffect(() => {
    unmountingRef.current = false;
    return () => {
      unmountingRef.current = true;
    };
  }, []);

  // Remember the opener and move focus into the overlay
  useEffect(() => {
    if (!isOpen) return;
    wasOpenRef.current = true;
    triggerRef.current = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => containerRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  // Restore focus when the overlay closes: either `isOpen` flips to false while it stays mounted,
  // or the parent unmounts it while open (`{open && <Sheet isOpen … />}`), which never flips
  // `isOpen` at all and used to leave focus on <body> (audit A-S5). An explicit returnFocusTo wins
  // over the captured opener; when the target is gone (its row was deleted) focus goes to the
  // page heading or the main landmark instead of <body>.
  useEffect(() => {
    if (!isOpen) return;
    return () => {
      if (!wasOpenRef.current) return;
      const unmounting = unmountingRef.current;
      const active = document.activeElement as HTMLElement | null;
      // On unmount, only reclaim focus that was lost with the overlay. If the page has already
      // moved focus somewhere real (a step heading, the next field), leave it there.
      if (
        unmounting &&
        active &&
        active !== document.body &&
        active.isConnected &&
        // Read at cleanup on purpose: the container mounts after `isOpen` flips (portal), so
        // there is no node to capture when this effect starts.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        !containerRef.current?.contains(active)
      ) {
        wasOpenRef.current = false;
        returnFocusRef.current = null;
        triggerRef.current = null;
        return;
      }
      wasOpenRef.current = false;
      const target = returnFocusRef.current ?? triggerRef.current;
      returnFocusRef.current = null;
      triggerRef.current = null;
      restoreFocusInPlace(target);
    };
  }, [isOpen]);

  // Escape key and focus trap
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Escape dismisses one layer, and the Tab trap belongs to the layer the user is actually in.
      if (overlayStack[overlayStack.length - 1] !== overlayId) return;

      if (closeOnEscape && event.key === 'Escape') {
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab' && containerRef.current) {
        const focusableElements = containerRef.current.querySelectorAll<HTMLElement>(
          OVERLAY_FOCUSABLE_SELECTOR,
        );
        if (focusableElements.length === 0) return;

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        } else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, overlayId]);

  // Close on a mousedown outside the dialog surface. A press on a toast never arrives here: the
  // toast stack stops mousedown from bubbling to the document (ToastProvider), so dismissing an
  // error toast shown over a dialog does not also close the dialog.
  useEffect(() => {
    if (!isOpen || !dismissOnScrim) return;

    const handleMouseDown = (event: MouseEvent) => {
      // A click inside a nested overlay is "outside" this one's container but must not dismiss it.
      if (overlayStack[overlayStack.length - 1] !== overlayId) return;

      const container = containerRef.current;
      if (container && !container.contains(event.target as Node)) {
        onCloseRef.current();
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [isOpen, dismissOnScrim, overlayId]);

  // Lock page scroll while open; released on close or unmount, once no other overlay holds it
  useEffect(() => {
    if (!isOpen || !lockScroll) return;
    lockPageScroll();
    return unlockPageScroll;
  }, [isOpen, lockScroll]);

  // Overlays that stay mounted while closed would otherwise portal during hydration: the server
  // emits nothing, the client immediately fills #modal-root, and React reports a mismatch and
  // regenerates the tree. Gating on useIsMounted keeps the first client render identical to the
  // server's (both null); the overlay portals on the next tick.
  const mounted = useIsMounted();
  const portalTarget = mounted ? document.getElementById(MODAL_ROOT_ID) : null;

  return { containerRef, portalTarget, mounted };
}
