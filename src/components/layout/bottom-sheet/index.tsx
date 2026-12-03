'use client';

import React, { useEffect, useId } from 'react';
import ReactDOM from 'react-dom';
import { HiOutlineX } from 'react-icons/hi';
import Button from '@/components/controls/button';
import { useOverlay } from '@/features/shared/hooks/use-overlay';
import styles from './bottom-sheet.module.scss';

interface BottomSheetCta {
  label: string;
  onClick: () => void;
}

interface BottomSheetProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  cta?: BottomSheetCta;
  children: React.ReactNode;
  className?: string;
  /** Focused on open instead of the sheet container (e.g. the first action button). */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
}

export default function BottomSheet({
  title,
  isOpen,
  onClose,
  cta,
  children,
  className,
  initialFocusRef,
}: BottomSheetProps) {
  const titleId = useId();

  // Focus capture and restoration, the Tab trap, Escape, the outside-mousedown dismiss, the body
  // scroll lock and the hydration-safe portal target all come from the shared overlay hook.
  const { containerRef, portalTarget } = useOverlay<HTMLDivElement>({ isOpen, onClose });

  // useOverlay focuses the dialog surface itself inside a requestAnimationFrame callback. When a
  // caller names a specific element instead, queue a second callback in the same frame: rAF runs
  // callbacks in the order they were queued, and this effect runs after the hook's, so this one
  // lands last and wins. Nothing focus-visible flickers because both land before the next paint.
  useEffect(() => {
    if (!isOpen || !initialFocusRef) return;
    const frame = requestAnimationFrame(() => initialFocusRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isOpen, initialFocusRef]);

  // Unlike Modal, this sheet stays mounted while closed (inert + visibility:hidden, so keyboard
  // users never tab into invisible buttons). That means the portal would otherwise render during
  // hydration: the server emits nothing here, while the client immediately fills #modal-root — and
  // React reports a hydration mismatch and regenerates the tree. useOverlay's `portalTarget` is
  // null until after mount, keeping the first client render identical to the server's (both null);
  // the sheet portals on the next tick.
  if (!portalTarget) return null;

  return ReactDOM.createPortal(
    <div className={`${styles.scrim} ${isOpen ? styles.scrimVisible : ''}`} aria-hidden={!isOpen}>
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        inert={!isOpen}
        className={`${styles.sheet} ${isOpen ? styles.sheetOpen : ''} ${className ?? ''}`}
      >
        <div className={styles.handle} aria-hidden="true" />
        <div className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <Button
            variant="quiet"
            iconOnly
            className={styles.closeButton}
            onClick={onClose}
            ariaLabel="Close"
          >
            <HiOutlineX aria-hidden="true" />
          </Button>
        </div>
        <div className={styles.body}>{children}</div>
        {cta && (
          <div className={styles.footer}>
            {/* The shared Button, not a copy of it — `style` defaults to primary, so the sheet's
                CTA inherits the DS pill and its states instead of drifting from them. */}
            <Button size="lg" fullWidth onClick={cta.onClick}>
              {cta.label}
            </Button>
          </div>
        )}
      </div>
    </div>,
    portalTarget,
  );
}
