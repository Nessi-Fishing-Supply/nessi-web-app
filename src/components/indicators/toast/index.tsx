'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styles from './toast.module.scss';
import { HiCheckCircle, HiExclamationCircle, HiInformationCircle, HiX } from 'react-icons/hi';

export type ToastType = 'success' | 'error' | 'info';

interface ToastProps {
  message: string;
  description: string;
  subtitle?: string;
  type: ToastType;
  /** How long a toast WITHOUT an action stays up. Hover and focus hold the timer. */
  duration?: number;
  /**
   * An optional link under the text, for the one obvious next step ("View cart"). A toast with
   * an action never times out: it stays until used or dismissed (Escape, the close button).
   */
  action?: { label: string; href: string };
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
  duration = 8000,
  toastId,
  onDismiss,
  visible,
}) => {
  const onDismissRef = useRef(onDismiss);
  const hasDismiss = Boolean(onDismiss);
  // A toast with an action is a next step, not a passing remark: it stays until the user acts on
  // it or dismisses it, because a timer would take the action away before many keyboard, switch
  // or screen-reader users reach it (audit A-S4, WCAG 2.2.1).
  const timed = hasDismiss && !action;
  // Hover and focus both hold the timer. Tracked separately, so leaving with the pointer while a
  // control inside still has focus does not restart it.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const remainingRef = useRef(duration);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  // A different toast in this slot gets its own full duration.
  useEffect(() => {
    remainingRef.current = duration;
  }, [toastId, duration]);

  useEffect(() => {
    if (!visible || !timed || paused) return;
    const startedAt = Date.now();
    const timer = setTimeout(() => onDismissRef.current?.(toastId), remainingRef.current);
    return () => {
      clearTimeout(timer);
      // Paused or replaced: keep only what was left, so hovering never extends the total.
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAt));
    };
  }, [visible, timed, paused, toastId]);

  if (!visible) return null;

  const Icon = icons[type];
  const isError = type === 'error';

  return (
    <div
      className={`${styles.toast} ${styles[type]}`}
      data-toast={toastId ?? ''}
      // Errors interrupt on their own. Everything else is announced by the provider's persistent
      // polite region it is inserted into: a status region created together with its text is
      // not announced reliably.
      role={isError ? 'alert' : undefined}
      aria-live={isError ? 'assertive' : undefined}
      aria-atomic={isError ? 'true' : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      onKeyDown={(event) => {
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
