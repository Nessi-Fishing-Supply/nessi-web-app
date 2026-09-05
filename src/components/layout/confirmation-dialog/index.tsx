'use client';

import { useEffect, useRef } from 'react';
import Button from '@/components/controls/button';
import Modal from '@/components/layout/modal';
import styles from './confirmation-dialog.module.scss';

interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'default' | 'destructive';
}

/**
 * The design system's first documented modal type: "confirm destructive — centered, no scrim
 * dismiss" (`docs/design/v1/components/extraction.md:414`).
 *
 * Three things about it are deliberate:
 *
 * 1. The `alertdialog` role is Modal's, not a wrapper's. This component used to render
 *    `role="alertdialog"` on a plain `<div>` inside Modal's `role="dialog" aria-modal="true"`
 *    container and call it an "override". A nested role does not override an ancestor role — it
 *    produces two nested dialog landmarks, only the outer of which is modal.
 * 2. `dismissOnScrim={false}`. A stray click on the background must not silently cancel a
 *    destructive decision. Escape and the close button still work; a miss does not.
 * 3. The actions are the shared Button, which models the DS's Danger and Ghost variants
 *    (`extraction.md:65`). The hand-rolled pair this replaced had a destructive button whose
 *    `:hover` set the same background as its rest state, so it gave no hover feedback at all.
 */
export default function ConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  variant = 'default',
}: ConfirmationDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Land on the least destructive action. `useOverlay` focuses the dialog container in its own
  // animation frame; this one is queued after it (child effects run before the parent's), so the
  // cancel button wins without either fighting the other.
  useEffect(() => {
    if (!isOpen) return;
    const frame = requestAnimationFrame(() => cancelRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      role="alertdialog"
      title={title}
      dismissOnScrim={false}
    >
      <p className={styles.message}>{message}</p>
      <div className={styles.actions}>
        <Button ref={cancelRef} variant="light" outline onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button variant={variant === 'destructive' ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
