import React, { useEffect, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { HiOutlineX } from 'react-icons/hi';
import { MODAL_ROOT_ID } from '@/features/shared/constants/dom-ids';
import styles from './modal.module.scss';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  /**
   * Element to focus when the modal closes; defaults to whatever was focused when it opened.
   * Snapshotted while open, so a caller may clear it in the same commit that closes the modal.
   */
  returnFocusTo?: HTMLElement | null;
}

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  ariaLabelledBy,
  ariaLabel,
  returnFocusTo,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  // Snapshot the explicit return target while the dialog is open. Callers often clear it in the
  // same commit that closes the dialog (the auth-modal store's close() nulls modal and
  // returnFocusTo together), so reading the prop at restore time would always see null.
  useEffect(() => {
    if (isOpen) returnFocusRef.current = returnFocusTo ?? null;
  }, [isOpen, returnFocusTo]);

  // Remember the opener and move focus into the dialog
  useEffect(() => {
    if (!isOpen) return;
    wasOpenRef.current = true;
    triggerRef.current = document.activeElement as HTMLElement | null;
    requestAnimationFrame(() => modalRef.current?.focus());
  }, [isOpen]);

  // Restore focus on close — an explicit returnFocusTo wins over the captured opener
  useEffect(() => {
    if (isOpen || !wasOpenRef.current) return;
    wasOpenRef.current = false;
    const target = returnFocusRef.current ?? triggerRef.current;
    returnFocusRef.current = null;
    triggerRef.current = null;
    target?.focus();
  }, [isOpen]);

  // Handle Escape key and focus trap
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key === 'Tab' && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll(FOCUSABLE_SELECTOR);
        if (focusableElements.length === 0) return;

        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        } else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Close on click outside
  const handleClickOutside = useCallback(
    (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        onClose();
      }
    },
    [onClose],
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen, handleClickOutside]);

  // Lock body scroll while open; always restore '' (never 'auto') on close or unmount
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const portalTarget = document.getElementById(MODAL_ROOT_ID);
  if (!portalTarget) return null;

  return ReactDOM.createPortal(
    <div className={styles.modalOverlay}>
      <div
        className={styles.modalContent}
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
        aria-label={!ariaLabelledBy ? ariaLabel || 'Dialog' : undefined}
      >
        <button className={styles.closeButton} onClick={onClose} aria-label="Close dialog">
          <HiOutlineX aria-hidden="true" />
        </button>
        {children}
      </div>
    </div>,
    portalTarget,
  );
};

export default Modal;
