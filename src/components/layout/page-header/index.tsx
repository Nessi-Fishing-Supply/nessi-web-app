'use client';

import React, { useId } from 'react';
import Link from 'next/link';
import { HiChevronLeft } from 'react-icons/hi';
import styles from './page-header.module.scss';

interface PageHeaderProps {
  title?: string;
  /** Back control as a button. Give exactly one of `onBack` / `backHref`. */
  onBack?: () => void;
  /** Back control as a link to an explicit route (never router.back()). */
  backHref?: string;
  /** Accessible name of the back control. */
  backLabel?: string;
  /** Use `p` when the page already owns its <h1> (the shell's detail bar does). */
  titleAs?: 'h1' | 'p';
  /** Use `div` when composed inside another landmark (the TopBar's <header>). */
  as?: 'header' | 'div';
  actions?: React.ReactNode;
  className?: string;
}

export default function PageHeader({
  title,
  onBack,
  backHref,
  backLabel = 'Go back',
  titleAs: TitleTag = 'h1',
  as: RootTag = 'header',
  actions,
  className,
}: PageHeaderProps) {
  const titleId = useId();

  let backControl: React.ReactNode = null;
  if (backHref) {
    backControl = (
      <Link href={backHref} className={styles.backButton} aria-label={backLabel}>
        <HiChevronLeft aria-hidden="true" />
      </Link>
    );
  } else if (onBack) {
    backControl = (
      <button type="button" className={styles.backButton} onClick={onBack} aria-label={backLabel}>
        <HiChevronLeft aria-hidden="true" />
      </button>
    );
  }

  return (
    <RootTag className={`${styles.header} ${className ?? ''}`}>
      {backControl}
      {title && (
        <TitleTag className={styles.title} id={titleId}>
          {title}
        </TitleTag>
      )}
      {actions && <div className={styles.actions}>{actions}</div>}
    </RootTag>
  );
}
