'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import { useRecentSearches } from '@/features/listings/hooks/use-recent-searches';
import RecentSearches from '@/features/listings/components/recent-searches';
import SearchPill from '@/features/shell/components/search-pill';
import styles from './browse-landing.module.scss';

/**
 * Browse tab destination, rendered by `/search` when there is no `q` and no filter param.
 * The shell owns `<main>`; this renders a `<div>` root with the page's single `<h1>`.
 */
export default function BrowseLanding() {
  const router = useRouter();
  const { recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches } =
    useRecentSearches();

  const handleRecentSelect = (term: string) => {
    addRecentSearch(term);
    router.push(`/search?q=${encodeURIComponent(term)}`);
  };

  return (
    <div className={styles.root}>
      <h1 className={styles.title}>Browse</h1>

      <SearchPill className={styles.search} />

      {recentSearches.length > 0 && (
        <div className={styles.recents}>
          <RecentSearches
            searches={recentSearches}
            onSelect={handleRecentSelect}
            onRemove={removeRecentSearch}
            onClearAll={clearRecentSearches}
          />
        </div>
      )}

      <ul className={styles.grid} aria-label="Categories">
        {LISTING_CATEGORIES.map(({ value, label, icon: Icon }) => (
          <li key={value}>
            <Link href={`/category/${value}`} className={styles.tile}>
              <Icon className={styles.tileIcon} aria-hidden="true" />
              <span className={styles.tileLabel}>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
