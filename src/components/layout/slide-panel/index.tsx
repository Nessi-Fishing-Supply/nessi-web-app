'use client';

import React from 'react';
import ReactDOM from 'react-dom';
import { useMediaQuery, LG_MEDIA_QUERY } from '@/features/shared/hooks/use-media-query';
import { useOverlay } from '@/features/shared/hooks/use-overlay';
import styles from './slide-panel.module.scss';

interface SlidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  ariaLabel: string;
}

const SlidePanel: React.FC<SlidePanelProps> = ({ isOpen, onClose, children, ariaLabel }) => {
  const isDesktop = useMediaQuery(LG_MEDIA_QUERY);

  // At lg and up the panel is a static column, not a dialog: no trap, no scroll lock, no Escape.
  const isOverlayOpen = isOpen && !isDesktop;
  const { containerRef, portalTarget } = useOverlay<HTMLDivElement>({
    isOpen: isOverlayOpen,
    onClose,
  });

  // Desktop: render inline, as a named region — the same name the phone's dialog carries, so the
  // panel is a landmark a screen reader can jump to rather than an anonymous column.
  if (isDesktop) {
    if (!isOpen) return null;
    return (
      <section className={styles.desktopPanel} aria-label={ariaLabel}>
        {children}
      </section>
    );
  }

  // Pre-mount, or no #modal-root to portal into
  if (!portalTarget) return null;

  return ReactDOM.createPortal(
    <div
      className={`${styles.overlay} ${isOpen ? styles.overlayVisible : ''}`}
      aria-hidden={!isOpen}
    >
      {/* Stays mounted while closed so consumer state survives — inert plus visibility:hidden keep
          a keyboard user from reaching the off-screen panel. */}
      <div
        className={`${styles.panel} ${isOpen ? styles.panelOpen : ''}`}
        ref={containerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        inert={!isOpen}
      >
        {children}
      </div>
    </div>,
    portalTarget,
  );
};

export default SlidePanel;
