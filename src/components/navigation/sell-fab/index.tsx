'use client';

import React from 'react';
import { HiPlus } from 'react-icons/hi';
import styles from './sell-fab.module.scss';

export interface SellFabProps {
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  /** `aria-busy` while auth / member / permissions are resolving; the owner holds a click made then until they resolve. */
  busy?: boolean;
  /** `fab` = 48px circle in the bottom pill; `pill` = 44px labelled button in the lg nav row. */
  variant?: 'fab' | 'pill';
  className?: string;
}

export default function SellFab({
  onClick,
  busy = false,
  variant = 'fab',
  className,
}: SellFabProps) {
  const classes = [variant === 'pill' ? styles.pill : styles.fab, className]
    .filter(Boolean)
    .join(' ');

  if (variant === 'pill') {
    return (
      <button
        type="button"
        className={classes}
        onClick={onClick}
        aria-busy={busy ? true : undefined}
        data-preload-dialog="sell auth"
      >
        <HiPlus className={styles.pillIcon} aria-hidden="true" />
        <span>Sell</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      aria-label="Sell your gear"
      aria-busy={busy ? true : undefined}
      data-preload-dialog="sell auth"
    >
      <HiPlus className={styles.icon} aria-hidden="true" />
    </button>
  );
}
