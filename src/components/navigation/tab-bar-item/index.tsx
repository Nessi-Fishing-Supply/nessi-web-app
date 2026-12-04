'use client';

import React from 'react';
import Link from 'next/link';
import type { IconType } from 'react-icons';
import styles from './tab-bar-item.module.scss';

/**
 * One primary-navigation destination. Not the `TabItem` exported by `@/components/controls`
 * (that one belongs to the Tabs control).
 */
export interface TabItem {
  id: string;
  label: string;
  href: string;
  icon: IconType;
  activeIcon: IconType;
  isActive: boolean;
  busy?: boolean;
  dot?: boolean;
  dotLabel?: string;
  gate?: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

export interface TabBarItemProps {
  item: TabItem;
  /** `bar` = floating pill below lg (icon over 9px label); `row` = lg text row in the TopBar. */
  variant?: 'bar' | 'row';
}

export default function TabBarItem({ item, variant = 'bar' }: TabBarItemProps) {
  const {
    label,
    href,
    icon: Icon,
    activeIcon: ActiveIcon,
    isActive,
    busy,
    dot,
    dotLabel,
    gate,
  } = item;
  const Glyph = isActive ? ActiveIcon : Icon;
  const accessibleName = dot && dotLabel ? `${label}, ${dotLabel}` : label;
  const className = [
    styles.item,
    variant === 'row' ? styles.row : styles.bar,
    isActive ? styles.active : '',
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <Glyph className={styles.icon} aria-hidden="true" />
      <span className={styles.label} aria-hidden="true">
        {label}
      </span>
      {dot && <span className={styles.dot} aria-hidden="true" />}
    </>
  );

  if (gate) {
    return (
      <button
        type="button"
        className={className}
        aria-haspopup="dialog"
        aria-label={accessibleName}
        onClick={gate}
        data-preload-dialog="sell auth"
      >
        {content}
      </button>
    );
  }

  return (
    <Link
      href={href}
      className={className}
      aria-label={accessibleName}
      aria-current={isActive ? 'page' : undefined}
      aria-busy={busy ? true : undefined}
    >
      {content}
    </Link>
  );
}
