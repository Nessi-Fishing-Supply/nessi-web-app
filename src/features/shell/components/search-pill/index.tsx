'use client';

import { flushSync } from 'react-dom';
import { HiSearch } from 'react-icons/hi';
import useShellStore from '@/features/shell/stores/shell-store';
import { SEARCH_OVERLAY_INPUT_ID } from '@/features/listings/constants/search';
import styles from './search-pill.module.scss';

export interface SearchPillProps {
  /** `'dark'` (default) sits on parchment page surfaces; `'light'` sits on the green TopBar. */
  tone?: 'light' | 'dark';
  className?: string;
}

const PLACEHOLDER = 'Search gear, brands, sellers…';

export default function SearchPill({ tone = 'dark', className }: SearchPillProps) {
  const handleClick = () => {
    // Render the overlay synchronously so its input exists before we focus it. Both happen inside
    // the same user-activation task, which is what makes iOS show the keyboard on the first tap.
    // The overlay's own requestAnimationFrame focus stays as the fallback.
    flushSync(() => {
      useShellStore.getState().openSearch();
    });
    document.getElementById(SEARCH_OVERLAY_INPUT_ID)?.focus();
  };

  return (
    <button
      type="button"
      className={[styles.pill, className].filter(Boolean).join(' ')}
      data-tone={tone}
      aria-label="Search"
      onClick={handleClick}
      data-preload-dialog="search"
    >
      <HiSearch className={styles.icon} aria-hidden="true" />
      <span className={styles.placeholder} aria-hidden="true">
        {PLACEHOLDER}
      </span>
    </button>
  );
}
