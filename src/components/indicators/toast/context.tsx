'use client';

import React, {
  createContext,
  useCallback,
  useContext,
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

  /**
   * One stable callback for the whole stack — each Toast hands back its own id. An
   * inline `() => dismiss(id)` would change identity on every provider render and
   * restart every running timer each time a new toast arrived.
   */
  const handleDismiss = useCallback((id?: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toasts.length > 0 && (
        <div className={styles.overlay}>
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
      )}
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
