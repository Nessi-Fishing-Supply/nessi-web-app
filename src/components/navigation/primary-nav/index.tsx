'use client';

import React from 'react';
import TabBarItem, { type TabItem } from '@/components/navigation/tab-bar-item';
import styles from './primary-nav.module.scss';

export interface PrimaryNavProps {
  items: TabItem[];
  sell: React.ReactNode;
  className?: string;
}

/**
 * The lg+ text row of the brand TopBar: the same TabItem[] as the BottomTabBar
 * (gating/active logic lives in useTabItems) plus the Sell pill. Hidden below lg
 * with display:none so exactly one "Primary" navigation is exposed per viewport.
 */
export default function PrimaryNav({ items, sell, className }: PrimaryNavProps) {
  return (
    <nav aria-label="Primary" className={`${styles.nav} ${className ?? ''}`}>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.id} className={styles.item}>
            <TabBarItem item={item} variant="row" />
          </li>
        ))}
        <li className={`${styles.item} ${styles.sellSlot}`}>{sell}</li>
      </ul>
    </nav>
  );
}
