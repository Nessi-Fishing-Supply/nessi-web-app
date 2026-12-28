'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import { useIsOverlayOpen } from '@/features/shared/hooks/use-overlay';
import { restoreFocus } from '@/features/shared/utils/focus';
import Toast, { type ToastType } from './index';
import styles from './toast.module.scss';

interface ToastData {
  message: string;
  description: string;
  subtitle?: string;
  type: ToastType;
  duration?: number;
  action?: { label: string; href: string };
  /**
   * Survive every route change until it times out. Without it a toast belongs to the page it
   * was raised on — except that it rides along with the navigation that raised it (see below).
   */
  persist?: boolean;
}

interface QueuedToast extends ToastData {
  id: string;
  /** Order of arrival, so the stack can tell toasts raised before a dialog opened from those after. */
  seq: number;
  /** The person pressed or typed something after it appeared, so it now belongs to this page. */
  settled: boolean;
}

interface ToastContextType {
  showToast: (data: ToastData) => void;
}

/**
 * How many toasts share the column before the oldest is retired. Two: on a phone the column hangs
 * under the TopBar, and a third toast would push the stack over the page's first screen of content.
 * The DS specifies no stacking behavior, so this is ours.
 */
export const MAX_VISIBLE_TOASTS = 2;

/** The open dialog surfaces, innermost last. A closed SlidePanel stays mounted but `inert`. */
const OPEN_DIALOG_SELECTOR = '[aria-modal="true"]:not([inert])';

/**
 * Which edge of the viewport the toast stack takes while a dialog is open: the top when the dialog
 * leaves room above it for the whole stack (a bottom sheet tops out at 85vh, so its grabber, title
 * and close button are never under a toast), otherwise the bottom (a full-height panel such as the
 * phone's order detail keeps its close button and title at the top).
 */
export function chooseOverlayEdge(
  dialog: { top: number; bottom: number } | null,
  stackHeight: number,
): 'top' | 'bottom' {
  if (!dialog || dialog.top >= stackHeight) return 'top';
  // No room above: the bottom, whether the dialog leaves room there (a centered dialog) or not (a
  // full-height panel, whose scrolling content is the least costly thing to cover briefly).
  return 'bottom';
}

/**
 * Marks a banner that sits directly under the top bar (profile setup, checkout hold, a draft or
 * no-access notice). Below lg the toast stack hangs from the top bar too, so it drops below any
 * such banner still on screen rather than covering its text and action.
 */
export const PAGE_TOP_BANNER_ATTR = 'data-page-top-banner';

/**
 * How far down the stack must start to clear the page-top banners still in view: the lowest bottom
 * edge among those in the upper half of the viewport, 0 when none is. Pure, for the effect below.
 */
export function pageTopBannerClearance(
  rects: { top: number; bottom: number }[],
  viewportHeight: number,
): number {
  let clearance = 0;
  for (const rect of rects) {
    if (rect.bottom <= 0 || rect.top >= viewportHeight / 2) continue;
    clearance = Math.max(clearance, rect.bottom);
  }
  return Math.round(clearance);
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<QueuedToast[]>([]);
  const nextId = useRef(0);
  const overlayOpen = useIsOverlayOpen();
  const pathname = usePathname();

  const showToast = useCallback((data: ToastData) => {
    nextId.current += 1;
    const queued: QueuedToast = {
      ...data,
      id: `toast-${nextId.current}`,
      seq: nextId.current,
      settled: false,
    };
    setToasts((current) => [...current, queued].slice(-MAX_VISIBLE_TOASTS));
  }, []);

  // A press or key anywhere after a toast appeared means the person has seen it and carried on, so
  // it now belongs to this page. A toast with no input since it appeared was raised by whatever is
  // navigating right now ("Listing published!" then the listing, "Welcome to Nessi" then
  // checkout) and rides along to the next page, once.
  useEffect(() => {
    function settle() {
      setToasts((current) =>
        current.some((toast) => !toast.settled)
          ? current.map((toast) => (toast.settled ? toast : { ...toast, settled: true }))
          : current,
      );
    }
    document.addEventListener('pointerdown', settle, true);
    document.addEventListener('keydown', settle, true);
    return () => {
      document.removeEventListener('pointerdown', settle, true);
      document.removeEventListener('keydown', settle, true);
    };
  }, []);

  // A route change clears the previous page's toasts: "Added to cart · View cart" must not follow
  // the guest to /cart and sit over the sign-in sheet there. A toast that rode along is settled
  // now, so the change after this one clears it.
  const previousPathRef = useRef(pathname);
  useEffect(() => {
    if (previousPathRef.current === pathname) return;
    previousPathRef.current = pathname;
    setToasts((current) =>
      current
        .filter((toast) => toast.persist || !toast.settled)
        .map((toast) => (toast.settled ? toast : { ...toast, settled: true })),
    );
  }, [pathname]);

  // Stable across re-renders. A new value object on every toast or overlay change would reach the
  // route below while it is still hydrating, and React answers an urgent context change in a
  // dehydrated boundary by discarding its server HTML for the loading fallback.
  const contextValue = useMemo(() => ({ showToast }), [showToast]);

  const stackRef = useRef<HTMLDivElement>(null);

  // When a dialog opens, the toasts already up are held until it closes ("Added to cart" must not
  // follow the guest into the sign-in sheet). A toast raised WHILE it is open is feedback for
  // something done in it ("Marked as arrived", "Report sent" in the phone's order sheet), so it
  // shows at once. Recorded during render (React's derived-state pattern) so a held toast is never
  // painted for a frame first: `holdThrough` is the newest toast that existed when it opened.
  const [overlayHold, setOverlayHold] = useState({ open: false, holdThrough: 0 });
  if (overlayHold.open !== overlayOpen) {
    setOverlayHold({ open: overlayOpen, holdThrough: toasts[toasts.length - 1]?.seq ?? 0 });
  }
  const isHeld = (toast: QueuedToast) =>
    overlayOpen && toast.type !== 'error' && toast.seq <= overlayHold.holdThrough;

  // While a dialog is open, the stack takes the viewport edge the dialog leaves free.
  const [overlayEdge, setOverlayEdge] = useState<'top' | 'bottom'>('top');
  useLayoutEffect(() => {
    if (!overlayOpen || !stackRef.current) return;
    const dialogs = document.querySelectorAll<HTMLElement>(OPEN_DIALOG_SELECTOR);
    const dialog = dialogs[dialogs.length - 1];
    setOverlayEdge(
      chooseOverlayEdge(
        dialog ? dialog.getBoundingClientRect() : null,
        stackRef.current.offsetHeight,
      ),
    );
  }, [overlayOpen, toasts]);

  // Below the top bar the stack would sit over a page-top banner and its action ("Continue setup"
  // on checkout). Publish how far down it must start, kept current while toasts are up and the page
  // scrolls. The stylesheet only reads it below lg, where the stack hangs from the top.
  const hasToasts = toasts.length > 0;
  useLayoutEffect(() => {
    const stack = stackRef.current;
    if (!stack || !hasToasts) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const banners = document.querySelectorAll<HTMLElement>(`[${PAGE_TOP_BANNER_ATTR}]`);
      const clearance = pageTopBannerClearance(
        Array.from(banners, (banner) => banner.getBoundingClientRect()),
        window.innerHeight,
      );
      stack.style.setProperty('--toast-banner-clearance', `${clearance}px`);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [hasToasts, toasts]);

  // A press on a toast is never a press "outside" whatever dialog, sheet or menu is open under it.
  // Every outside-press dismiss in the app listens for mousedown on the document (useOverlay,
  // useMenu, the account menu, site search), so stopping it here exempts toasts from all of them
  // in one place. Tapping a toast's close button used to close the sign-in sheet beneath it. Only
  // propagation is stopped, so the press still focuses and clicks as usual.
  useEffect(() => {
    const stack = stackRef.current;
    if (!stack) return;
    const stop = (event: Event) => event.stopPropagation();
    stack.addEventListener('mousedown', stop);
    return () => stack.removeEventListener('mousedown', stop);
  }, []);
  /** Where focus was before Alt+T jumped into the stack, so Escape can send it back. */
  const returnFocusRef = useRef<HTMLElement | null>(null);

  /**
   * One stable callback for the whole stack — each Toast hands back its own id. An
   * inline `() => dismiss(id)` would change identity on every provider render and
   * restart every running timer each time a new toast arrived.
   */
  const handleDismiss = useCallback((id?: string) => {
    // Dismissing the toast that holds focus must not drop focus to <body>.
    const stack = stackRef.current;
    const active = document.activeElement;
    if (stack && active && stack.contains(active)) {
      const target = returnFocusRef.current;
      returnFocusRef.current = null;
      // Back to where Alt+T came from; failing that, into the open dialog, else the page heading.
      const dialogs = document.querySelectorAll<HTMLElement>(OPEN_DIALOG_SELECTOR);
      restoreFocus(target?.isConnected ? target : dialogs[dialogs.length - 1]);
    }
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  // Alt+T reaches the newest toast from anywhere (its first control: the action, else the close
  // button). A toast sits at the end of the document, so without this a keyboard user would have
  // to Tab through the whole page to get to "View cart" (audit A-S4). Announced in each action
  // toast ("Press Alt+T to go to it"). `code` is used because Option+T types a character on macOS.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.altKey || event.code !== 'KeyT') return;
      const toastsInStack = stackRef.current?.querySelectorAll<HTMLElement>(
        '[data-toast]:not([data-toast-held])',
      );
      const newest = toastsInStack?.[toastsInStack.length - 1];
      const control = newest?.querySelector<HTMLElement>('a[href], button');
      if (!control) return;
      event.preventDefault();
      if (!stackRef.current?.contains(document.activeElement)) {
        returnFocusRef.current = document.activeElement as HTMLElement | null;
      }
      control.focus();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {/* Always mounted, empty until a toast arrives: a live region must exist before its
          content changes for screen readers to announce the change. Error toasts carry their
          own role="alert" inside it and are announced assertively. */}
      <div
        ref={stackRef}
        className={styles.overlay}
        aria-live="polite"
        aria-relevant="additions"
        data-overlay-open={overlayOpen ? '' : undefined}
        data-overlay-edge={overlayOpen ? overlayEdge : undefined}
      >
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            toastId={toast.id}
            visible
            // A toast that was up before a dialog opened waits (announced, not painted, not
            // counting down) until it closes. Errors and toasts raised inside it show at once.
            held={isHeld(toast)}
            type={toast.type}
            message={toast.message}
            description={toast.description}
            subtitle={toast.subtitle}
            duration={toast.duration}
            action={toast.action}
            onDismiss={handleDismiss}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
