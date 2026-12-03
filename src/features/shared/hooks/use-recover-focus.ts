import { useEffect, useRef, type RefObject } from 'react';
import { focusAndAnnounce } from '@/features/shared/utils/focus';

/**
 * After an action inside a panel changes its state, the control that was pressed is often gone
 * (Ship, It arrived, Accept): the browser drops focus to `<body>` and a keyboard or screen-reader
 * user is thrown to the top of the document. `useOverlay`'s fallback cannot catch it, because no
 * overlay closes — the panel simply re-renders.
 *
 * When `key` (the panel's status) changes and focus was last inside `containerRef` but is now
 * nowhere (`<body>`), this moves it to `headingRef` (the status heading) and announces `message`.
 * Focus that is somewhere real — another control, a dialog the action opened — is left alone, so
 * a status change pushed by someone else never steals focus.
 */
export function useRecoverFocus(
  containerRef: RefObject<HTMLElement | null>,
  headingRef: RefObject<HTMLElement | null>,
  key: unknown,
  message?: string | ((key: unknown) => string | undefined),
): void {
  const focusWasInside = useRef(false);
  const previous = useRef(key);
  const messageRef = useRef(message);
  useEffect(() => {
    messageRef.current = message;
  }, [message]);

  useEffect(() => {
    function onFocusIn(event: FocusEvent) {
      const container = containerRef.current;
      focusWasInside.current = !!container && container.contains(event.target as Node);
    }
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, [containerRef]);

  useEffect(() => {
    if (Object.is(previous.current, key)) return;
    const frame = requestAnimationFrame(() => {
      previous.current = key;
      const active = document.activeElement;
      const lost = !active || active === document.body || !active.isConnected;
      if (!lost || !focusWasInside.current) return;
      const current = messageRef.current;
      const text = typeof current === 'function' ? current(key) : current;
      focusAndAnnounce(headingRef.current, text);
    });
    return () => cancelAnimationFrame(frame);
  }, [key, headingRef]);
}
