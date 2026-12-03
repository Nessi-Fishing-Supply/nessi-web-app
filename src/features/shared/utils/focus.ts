import { MAIN_CONTENT_ID } from '@/features/shared/constants/dom-ids';

/**
 * Focus management shared by every place that changes what a keyboard or screen-reader user is
 * looking at: a wizard or checkout step, a form that swaps itself for a confirmation, an overlay
 * that unmounts. One definition, so "move focus to this heading and announce it" behaves the same
 * everywhere (audit A-S5, A-S9, A-M15).
 */

const ANNOUNCER_ID = 'nessi-live-announcer';

/** Natively focusable elements need no tabindex; anything else gets `-1` so script can focus it. */
const NATIVELY_FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

/**
 * The persistent polite live region. It is created once and never removed: a live region inserted
 * together with its text is not announced reliably, so the region must exist before the text
 * changes.
 */
function getAnnouncer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let region = document.getElementById(ANNOUNCER_ID);
  if (!region) {
    region = document.createElement('div');
    region.id = ANNOUNCER_ID;
    region.className = 'sr-only';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-atomic', 'true');
    document.body.appendChild(region);
  }
  return region;
}

let announceTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Speak `message` through the shared polite live region. The text is cleared first and written on
 * the next tick, so announcing the same sentence twice in a row is still heard twice.
 */
export function announce(message: string): void {
  const region = getAnnouncer();
  if (!region) return;
  region.textContent = '';
  if (announceTimer) clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    region.textContent = message;
    announceTimer = null;
  }, 50);
}

/**
 * Move focus to `target`, making it programmatically focusable first when it is a heading or other
 * static element. Returns whether focus actually landed there (it will not on a disconnected,
 * hidden or disabled element).
 */
export function focusElement(
  target: HTMLElement | null | undefined,
  { makeFocusable = true }: { makeFocusable?: boolean } = {},
): boolean {
  if (!target || !target.isConnected || target === document.body) return false;
  if (makeFocusable && !target.matches(NATIVELY_FOCUSABLE)) target.setAttribute('tabindex', '-1');
  target.focus();
  return document.activeElement === target;
}

/**
 * Focus a heading (or any landmark-ish element) and optionally announce a sentence with it, for a
 * step or state change where the control the user pressed is gone. Focusing the heading makes a
 * screen reader read it; `message` adds what the heading alone does not say ("Step 2 of 3").
 */
export function focusAndAnnounce(
  target: HTMLElement | null | undefined,
  message?: string,
): boolean {
  const landed = focusElement(target);
  if (message) announce(message);
  return landed;
}

/**
 * Where focus goes when the element it should return to no longer exists: the page's `<h1>`, then
 * the main landmark (`tabIndex={-1}` already). Returns whether anything took focus.
 */
export function focusPageFallback(): boolean {
  if (typeof document === 'undefined') return false;
  const main = document.getElementById(MAIN_CONTENT_ID);
  const heading = (main ?? document).querySelector<HTMLElement>('h1');
  if (heading && focusElement(heading)) return true;
  return focusElement(main);
}

/**
 * Restore focus to `target`, falling back to the page heading or main landmark when the target is
 * gone or cannot take focus (a deleted row's button, a control that is now disabled).
 */
export function restoreFocus(target: HTMLElement | null | undefined): void {
  // The opener is restored as it is: never give an arbitrary element a tabindex it did not have.
  if (focusElement(target, { makeFocusable: false })) return;
  focusPageFallback();
}
