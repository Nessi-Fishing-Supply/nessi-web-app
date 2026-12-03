'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styles from './toast.module.scss';
import { HiCheckCircle, HiExclamationCircle, HiInformationCircle, HiX } from 'react-icons/hi';

export type ToastType = 'success' | 'error' | 'info';

/**
 * How long a toast without an action stays up. An error says something went wrong and usually
 * what to do next, so it gets longer than a confirmation. The DS's 4s was judged too short to read
 * a two-line toast (exceptions.md, Toast); these are ours.
 */
export const TOAST_DURATIONS: Record<ToastType, number> = {
  success: 6000,
  info: 6000,
  error: 10000,
};

/**
 * How long a toast WITH an action stays up. WCAG 2.2.1 (Timing Adjustable) is met because every
 * toast action is also reachable somewhere permanent ("View cart" is the TopBar cart icon), the
 * timer holds while a mouse is over the toast or keyboard focus is in it, and Alt+T reaches it.
 * The audit (A-S4) asked for at least 20s. A toast whose action exists nowhere else must not use
 * an action toast at all: put that action on the page.
 */
export const ACTION_TOAST_DURATION = 20000;

/** How long after a press a focus event still belongs to that press (see `pressedAtRef`). */
const PRESS_FOCUS_WINDOW = 1000;

interface ToastProps {
  message: string;
  description: string;
  subtitle?: string;
  type: ToastType;
  /**
   * How long a toast WITHOUT an action stays up; defaults by type (TOAST_DURATIONS). A mouse over
   * the toast and keyboard focus inside it hold the timer; a finger tapping it does not.
   */
  duration?: number;
  /**
   * An optional link under the text, for the one obvious next step ("View cart"). A toast with
   * an action stays up for ACTION_TOAST_DURATION, at least `duration`. The action must also be
   * reachable without the toast.
   */
  action?: { label: string; href: string };
  /**
   * Waiting behind an open dialog: in the live region (so it is announced now) but not painted,
   * not counting down and not reachable with Alt+T, so it never covers the dialog's controls.
   */
  held?: boolean;
  /**
   * Identity of this toast within a stack. The auto-dismiss timer is keyed on it, so a
   * different toast never inherits an already-running timer from the one before it, and
   * it is handed back to `onDismiss` so one stable callback can serve the whole stack.
   */
  toastId?: string;
  onDismiss?: (toastId?: string) => void;
  visible: boolean;
}

/**
 * Circle-family glyphs so the leading icon never reads as a second close button —
 * the dismiss control is the only bare X in the pill.
 */
const icons = {
  success: HiCheckCircle,
  error: HiExclamationCircle,
  info: HiInformationCircle,
};

/**
 * The pill only. The fixed, bottom-anchored stack container lives in ToastProvider, so
 * several of these can share one column — a Toast that owned its own fixed container
 * could only ever be the single toast on screen.
 */
const Toast: React.FC<ToastProps> = ({
  message,
  description,
  subtitle,
  action,
  type,
  duration: requestedDuration,
  toastId,
  onDismiss,
  visible,
  held = false,
}) => {
  const onDismissRef = useRef(onDismiss);
  const hasDismiss = Boolean(onDismiss);
  const plainDuration = requestedDuration ?? TOAST_DURATIONS[type];
  const duration = action ? Math.max(plainDuration, ACTION_TOAST_DURATION) : plainDuration;
  const timed = hasDismiss;
  // A mouse over the toast and keyboard focus inside it both hold the timer, tracked separately so
  // leaving with the mouse while a control inside still has focus does not restart it. A finger
  // never holds it: a phone keeps a tapped element "hovered" and focused until the next tap
  // elsewhere, which left a tapped toast parked over the button underneath (guest-to-buyer e2e).
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const remainingRef = useRef(duration);
  /**
   * When the last press inside the toast began. On a phone the focus a tap causes arrives after
   * pointerup (with the compatibility mouse events), so "is a press in progress" is not enough:
   * focus within PRESS_FOCUS_WINDOW of a press is taken as the press's, not the keyboard's.
   */
  const pressedAtRef = useRef(-Infinity);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  // A different toast in this slot gets its own full duration.
  useEffect(() => {
    remainingRef.current = duration;
  }, [toastId, duration]);

  useEffect(() => {
    if (!visible || !timed || paused || held) return;
    const startedAt = Date.now();
    const timer = setTimeout(() => onDismissRef.current?.(toastId), remainingRef.current);
    return () => {
      clearTimeout(timer);
      // Paused or replaced: keep only what was left, so hovering never extends the total.
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAt));
    };
  }, [visible, timed, paused, held, toastId]);

  if (!visible) return null;

  const Icon = icons[type];
  const isError = type === 'error';

  return (
    <div
      className={`${styles.toast} ${styles[type]}${held ? ` ${styles.held}` : ''}`}
      data-toast={toastId ?? ''}
      data-toast-held={held ? '' : undefined}
      // Errors interrupt on their own. Everything else is announced by the provider's persistent
      // polite region it is inserted into: a status region created together with its text is
      // not announced reliably.
      role={isError ? 'alert' : undefined}
      aria-live={isError ? 'assertive' : undefined}
      aria-atomic={isError ? 'true' : undefined}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onPointerCancel={() => setHovered(false)}
      onPointerDown={() => {
        pressedAtRef.current = Date.now();
      }}
      onFocus={() => {
        // Keyboard focus (Tab, Alt+T) holds the timer; the focus a tap or click leaves behind does not.
        if (Date.now() - pressedAtRef.current > PRESS_FOCUS_WINDOW) setFocused(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      onKeyDown={(event) => {
        // Keyboard use inside the toast after a tap: from here on it is keyboard focus.
        if (event.key === 'Tab') setFocused(true);
        if (event.key === 'Escape' && onDismiss) {
          event.stopPropagation();
          onDismiss(toastId);
        }
      }}
    >
      <Icon className={styles.icon} aria-hidden="true" />
      <div className={styles.body}>
        <p className={styles.message}>{message}</p>
        <p className={styles.description}>{description}</p>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        {action && (
          <>
            <Link href={action.href} className={styles.action} onClick={() => onDismiss?.(toastId)}>
              {action.label}
            </Link>
            {hasDismiss && <span className="sr-only"> Press Alt+T to go to it.</span>}
          </>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          className={styles.close}
          onClick={() => onDismiss(toastId)}
          aria-label="Dismiss notification"
        >
          <HiX aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export default Toast;
