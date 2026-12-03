'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import Toast, { type ToastType } from './index';
import styles from './toast.module.scss';

interface ToastData {
  message: string;
  description: string;
  subtitle?: string;
  type: ToastType;
  duration?: number;
  action?: { label: string; href: string };
}

interface QueuedToast extends ToastData {
  id: string;
}

interface ToastContextType {
  showToast: (data: ToastData) => void;
}

/**
 * How many toasts share the column before the oldest is retired. Three is the point at
 * which the stack still reads as a stack rather than a wall — the DS specifies no
 * stacking behavior, so this is ours.
 */
const MAX_VISIBLE_TOASTS = 3;

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<QueuedToast[]>([]);
  const nextId = useRef(0);

  const showToast = useCallback((data: ToastData) => {
    nextId.current += 1;
    const queued: QueuedToast = { ...data, id: `toast-${nextId.current}` };
    setToasts((current) => [...current, queued].slice(-MAX_VISIBLE_TOASTS));
  }, []);

  const stackRef = useRef<HTMLDivElement>(null);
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
      if (target?.isConnected) target.focus();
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
      const toastsInStack = stackRef.current?.querySelectorAll<HTMLElement>('[data-toast]');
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
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Always mounted, empty until a toast arrives: a live region must exist before its
          content changes for screen readers to announce the change. Error toasts carry their
          own role="alert" inside it and are announced assertively. */}
      <div ref={stackRef} className={styles.overlay} aria-live="polite" aria-relevant="additions">
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            toastId={toast.id}
            visible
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
