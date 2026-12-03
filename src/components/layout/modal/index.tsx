import React, { useId } from 'react';
import ReactDOM from 'react-dom';
import { HiOutlineX } from 'react-icons/hi';
import { useOverlay } from '@/features/shared/hooks/use-overlay';
import Button from '@/components/controls/button';

import styles from './modal.module.scss';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  /**
   * Rendered as the dialog's own DS header (17px / 600) and used as the accessible name.
   * Prefer this over hand-rolling a heading in `children` — the header reserves the close
   * button's footprint properly instead of relying on the sibling-padding fallback below.
   */
  title?: string;
  /**
   * `alertdialog` for a confirmation that interrupts the user and demands a decision. Callers
   * pass this instead of nesting a second dialog role inside `children`.
   */
  role?: 'dialog' | 'alertdialog';
  /**
   * Dismiss when a mousedown lands outside the panel. The DS's first documented modal type is
   * "confirm destructive — centered, NO scrim dismiss", so destructive confirmations pass false
   * and a stray background click can no longer discard the decision.
   */
  dismissOnScrim?: boolean;
  /**
   * Element to focus when the modal closes; defaults to whatever was focused when it opened.
   * Snapshotted while open, so a caller may clear it in the same commit that closes the modal.
   */
  returnFocusTo?: HTMLElement | null;
}

const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  ariaLabelledBy,
  ariaLabel,
  title,
  role = 'dialog',
  dismissOnScrim = true,
  returnFocusTo,
}) => {
  const generatedTitleId = useId();
  const titleId = title ? generatedTitleId : undefined;

  const { containerRef, portalTarget } = useOverlay<HTMLDivElement>({
    isOpen,
    onClose,
    dismissOnScrim,
    returnFocusTo,
  });

  if (!isOpen || !portalTarget) return null;

  // An explicit ariaLabelledBy from the caller still wins — 22 of the 24 call sites still supply
  // their own heading (12 an <h2>, 8 an <h3>, 2 none at all) rather than passing `title`.
  const labelledBy = ariaLabelledBy ?? titleId;

  return ReactDOM.createPortal(
    <div className={styles.modalOverlay}>
      <div
        className={`${styles.modalContent}${title ? '' : ` ${styles.untitled}`}`}
        ref={containerRef}
        tabIndex={-1}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={!labelledBy ? ariaLabel || 'Dialog' : undefined}
      >
        <Button
          variant="quiet"
          iconOnly
          className={styles.closeButton}
          onClick={onClose}
          ariaLabel="Close dialog"
        >
          <HiOutlineX aria-hidden="true" />
        </Button>
        {title && (
          <h2 id={titleId} className={styles.modalTitle}>
            {title}
          </h2>
        )}
        {children}
      </div>
    </div>,
    portalTarget,
  );
};

export default Modal;
