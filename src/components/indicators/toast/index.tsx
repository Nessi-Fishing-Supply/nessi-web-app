'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import styles from './toast.module.scss';
import { HiCheckCircle, HiExclamationCircle, HiInformationCircle, HiX } from 'react-icons/hi';

export type ToastType = 'success' | 'error' | 'info';

interface ToastProps {
  message: string;
  description: string;
  subtitle?: string;
  type: ToastType;
  duration?: number;
  /** An optional link under the text, for the one obvious next step ("View cart"). */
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

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!visible || !hasDismiss) return;

    const timer = setTimeout(() => onDismissRef.current?.(toastId), duration);
    return () => clearTimeout(timer);
  }, [visible, duration, toastId, hasDismiss]);

  if (!visible) return null;

  const Icon = icons[type];

  return (
    <div
      className={`${styles.toast} ${styles[type]}`}
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
    >
      <Icon className={styles.icon} aria-hidden="true" />
      <div className={styles.body}>
        <p className={styles.message}>{message}</p>
        <p className={styles.description}>{description}</p>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        {action && (
          <Link href={action.href} className={styles.action} onClick={() => onDismiss?.(toastId)}>
            {action.label}
          </Link>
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
