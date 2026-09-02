'use client';

import React from 'react';
import TabBarItem, { type TabItem } from '@/components/navigation/tab-bar-item';
import styles from './bottom-tab-bar.module.scss';

export interface BottomTabBarProps {
  items: TabItem[];
  /** The Sell FAB, rendered in the centre slot. */
  sell: React.ReactNode;
  /** HTML `hidden` — keyboard open or route opted out (`config.bottomBar === false`). */
  hidden?: boolean;
  /** HTML `inert` — a shell overlay (sheet, modal, search) is open above the bar. */
  inert?: boolean;
  className?: string;
}

export default function BottomTabBar({
  items,
  sell,
  hidden = false,
  inert = false,
  className,
}: BottomTabBarProps) {
  const leading = items.slice(0, 2);
  const trailing = items.slice(2);

  return (
    <nav
      aria-label="Primary"
      data-shell-bottom-bar=""
      hidden={hidden}
      inert={inert}
      className={[styles.bar, className].filter(Boolean).join(' ')}
    >
      <ul className={styles.list}>
        {leading.map((item) => (
          <li key={item.id} className={styles.slot}>
            <TabBarItem item={item} />
          </li>
        ))}
        <li className={styles.sellSlot}>{sell}</li>
        {trailing.map((item) => (
          <li key={item.id} className={styles.slot}>
            <TabBarItem item={item} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
