'use client';

import React, { useEffect } from 'react';
import styles from './toast.module.scss';
import { HiCheckCircle, HiExclamationCircle, HiInformationCircle, HiX } from 'react-icons/hi';

export type ToastType = 'success' | 'error' | 'info';

interface ToastProps {
  message: string;
  description: string;
  subtitle?: string;
  type: ToastType;
  duration?: number;
  onDismiss?: () => void;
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

const Toast: React.FC<ToastProps> = ({
  message,
  description,
  subtitle,
  type,
  duration = 8000,
  onDismiss,
  visible,
}) => {
  useEffect(() => {
    if (!visible || !onDismiss) return;

    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [visible, duration, onDismiss]);

  if (!visible) return null;

  const Icon = icons[type];

  return (
    <div
      className={styles.overlay}
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
    >
      <div className={`${styles.toast} ${styles[type]}`}>
        <Icon className={styles.icon} aria-hidden="true" />
        <div className={styles.body}>
          <p className={styles.message}>{message}</p>
          <p className={styles.description}>{description}</p>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        {onDismiss && (
          <button
            type="button"
            className={styles.close}
            onClick={onDismiss}
            aria-label="Dismiss notification"
          >
            <HiX aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};

export default Toast;
