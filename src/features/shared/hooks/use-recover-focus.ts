import { useEffect, useRef, type RefObject } from 'react';
import { focusAndAnnounce } from '@/features/shared/utils/focus';

/** How long after this user's own action in the panel a status change still counts as its result. */
export const RECOVER_FOCUS_WINDOW_MS = 20_000;

/**
 * After an action inside a panel changes its state, the control that was pressed is often gone
 * (Ship, It arrived, Accept): the browser drops focus to `<body>` and a keyboard or screen-reader
 * user is thrown to the top of the document. `useOverlay`'s fallback cannot catch it, because no
 * overlay closes — the panel simply re-renders.
 *
 * When `key` (the panel's status) changes, focus moves to `headingRef` (the status heading) and
 * `message` is announced only if all of these hold:
 *
 * - this user acted in the panel (a click, which keyboard activation also fires) within
 *   `RECOVER_FOCUS_WINDOW_MS` — a status change pushed by someone else (realtime) never moves focus;
 * - focus was on a control inside the panel and stayed there: a click on blank space, a pointer
 *   press elsewhere, or tabbing away forgets it (focus going to `<body>` fires no `focusin`, so
 *   `focusin` alone cannot tell);
 * - that control has been removed, and focus is now nowhere (`<body>`).
 */
export function useRecoverFocus(
  containerRef: RefObject<HTMLElement | null>,
  headingRef: RefObject<HTMLElement | null>,
  key: unknown,
  message?: string | ((key: unknown) => string | undefined),
): void {
  /** The control inside the panel that has focus, until focus is known to have gone elsewhere. */
  const focusedInside = useRef<Element | null>(null);
  const lastActionAt = useRef(0);
  const previous = useRef(key);
  const messageRef = useRef(message);
  useEffect(() => {
    messageRef.current = message;
  }, [message]);

  useEffect(() => {
    const inside = (node: EventTarget | null) =>
      !!containerRef.current && node instanceof Node && containerRef.current.contains(node);

    function onFocusIn(event: FocusEvent) {
      focusedInside.current = inside(event.target) ? (event.target as Element) : null;
    }
    function onFocusOut(event: FocusEvent) {
      if (event.target !== focusedInside.current) return;
      const target = event.target as Element;
      if (event.relatedTarget) {
        // Moved somewhere real; `focusin` records it if that is inside the panel.
        if (!inside(event.relatedTarget)) focusedInside.current = null;
        return;
      }
      // To nowhere: either the control was removed (keep it, to recover), or the user clicked
      // blank space / left the window while it still exists (forget it). Decide once it settles.
      setTimeout(() => {
        if (focusedInside.current === target && target.isConnected) focusedInside.current = null;
      }, 0);
    }
    function onPointerDown(event: PointerEvent) {
      // A press anywhere but the focused control moves focus away from it, or nowhere.
      const current = focusedInside.current;
      if (current && !(event.target instanceof Node && current.contains(event.target))) {
        focusedInside.current = null;
      }
    }
    function onClick(event: MouseEvent) {
      if (inside(event.target)) lastActionAt.current = Date.now();
    }
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('click', onClick, true);
    };
  }, [containerRef]);

  useEffect(() => {
    if (Object.is(previous.current, key)) return;
    const frame = requestAnimationFrame(() => {
      previous.current = key;
      const ownAction = Date.now() - lastActionAt.current <= RECOVER_FOCUS_WINDOW_MS;
      const control = focusedInside.current;
      const active = document.activeElement;
      const lost = !active || active === document.body || !active.isConnected;
      if (!ownAction || !control || control.isConnected || !lost) return;
      focusedInside.current = null;
      lastActionAt.current = 0;
      const current = messageRef.current;
      const text = typeof current === 'function' ? current(key) : current;
      focusAndAnnounce(headingRef.current, text);
    });
    return () => cancelAnimationFrame(frame);
  }, [key, headingRef]);
}
