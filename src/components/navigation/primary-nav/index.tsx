'use client';

import React from 'react';
import TabBarItem, { type TabItem } from '@/components/navigation/tab-bar-item';
import styles from './primary-nav.module.scss';

export interface PrimaryNavProps {
  items: TabItem[];
  /**
   * Optional trailing slot. The shell no longer passes one: Sell moved into the TopBar's
   * action cluster, which centres this nav on the true bar centre and is the more honest
   * placement anyway — Sell creates a listing, it is not a destination, so it does not
   * belong inside a navigation landmark.
   */
  sell?: React.ReactNode;
  className?: string;
}

/**
 * The lg+ text row of the brand TopBar: the same TabItem[] as the BottomTabBar
 * (gating/active logic lives in useTabItems), less Home: the logo right beside this row already
 * goes there. The phone's bottom bar keeps its Home tab. Hidden below lg
 * with display:none so exactly one "Primary" navigation is exposed per viewport.
 */
export default function PrimaryNav({ items, sell, className }: PrimaryNavProps) {
  const links = items.filter((item) => item.id !== 'home');

  return (
    <nav aria-label="Primary" className={`${styles.nav} ${className ?? ''}`}>
      <ul className={styles.list}>
        {links.map((item) => (
          <li key={item.id} className={styles.item}>
            <TabBarItem item={item} variant="row" />
          </li>
        ))}
        {sell ? <li className={`${styles.item} ${styles.sellSlot}`}>{sell}</li> : null}
      </ul>
    </nav>
  );
}
