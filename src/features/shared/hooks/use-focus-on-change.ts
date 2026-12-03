import { useEffect, useRef, type RefObject } from 'react';
import { focusAndAnnounce } from '@/features/shared/utils/focus';

/**
 * Move focus to `ref` (typically a step heading) whenever `key` changes after the first render,
 * and optionally announce a sentence with it. The first render is skipped: arriving on a page is
 * the page's job (the skip link and `<h1>`), not a step change.
 *
 * Focus moves on the next animation frame so the new step's markup is committed and visible
 * first. This is the one shared implementation of "the control you pressed is gone: here is
 * where you are now" (checkout steps, forms that swap for a confirmation).
 */
export function useFocusOnChange(
  ref: RefObject<HTMLElement | null>,
  key: unknown,
  message?: string | ((key: unknown) => string | undefined),
): void {
  const previous = useRef(key);
  const messageRef = useRef(message);
  useEffect(() => {
    messageRef.current = message;
  }, [message]);

  useEffect(() => {
    if (Object.is(previous.current, key)) return;
    // `previous` is updated inside the frame, not here: a cleanup that cancels the frame (a
    // re-render, or React's development double-invoke) must leave the change still pending.
    const frame = requestAnimationFrame(() => {
      previous.current = key;
      const current = messageRef.current;
      const text = typeof current === 'function' ? current(key) : current;
      focusAndAnnounce(ref.current, text);
    });
    return () => cancelAnimationFrame(frame);
  }, [key, ref]);
}
