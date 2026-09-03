'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { HiSearch, HiOutlineX } from 'react-icons/hi';
import DesktopSearchDropdown from '@/features/listings/components/desktop-search-dropdown';
import { useAutocomplete } from '@/features/listings/hooks/use-autocomplete';
import { useRecentSearches } from '@/features/listings/hooks/use-recent-searches';
import type { AutocompleteSuggestion } from '@/features/listings/types/search';
import type { ListingCategory } from '@/features/listings/types/listing';
import styles from './site-search.module.scss';

export interface SiteSearchProps {
  className?: string;
}

const INPUT_ID = 'site-search';
const LIST_ID = 'desktop-search-suggestions';
/** Lets a mousedown inside the dropdown land before the field's blur closes it. */
const BLUR_CLOSE_MS = 200;

/**
 * md+ inline search combobox on the green bar. Behaviour is the former Navbar
 * form (navbar/index.tsx L96–149, L278–350) moved verbatim; only the styling is new.
 */
export default function SiteSearch({ className }: SiteSearchProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [open, setOpen] = useState(false);

  const { recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches } =
    useRecentSearches();
  const { data: suggestions = [] } = useAutocomplete(query);
  const hasSuggestions = suggestions.length > 0 && query.length >= 2;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;

    const term =
      activeIndex >= 0 && suggestions[activeIndex] ? suggestions[activeIndex].term : query.trim();

    addRecentSearch(term);
    router.push(`/search?q=${encodeURIComponent(term)}`);
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!hasSuggestions) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev >= suggestions.length - 1 ? 0 : prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleSelectSuggestion = (suggestion: AutocompleteSuggestion) => {
    addRecentSearch(suggestion.term);
    router.push(`/search?q=${encodeURIComponent(suggestion.term)}`);
    setQuery(suggestion.term);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleSelectCategory = (category: ListingCategory) => {
    router.push(`/search?category=${category}`);
    setOpen(false);
    inputRef.current?.blur();
  };

  const handleSelectRecent = (term: string) => {
    router.push(`/search?q=${encodeURIComponent(term)}`);
    setQuery(term);
    setOpen(false);
    inputRef.current?.blur();
  };

  const clearInput = () => {
    setQuery('');
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  return (
    <form
      className={`${styles.form} ${className ?? ''}`}
      role="search"
      aria-label="Site search"
      onSubmit={handleSubmit}
    >
      <label htmlFor={INPUT_ID} className="sr-only">
        Search fishing gear
      </label>
      <div className={styles.field}>
        <span className={styles.icon}>
          <HiSearch aria-hidden="true" />
        </span>
        <input
          ref={inputRef}
          id={INPUT_ID}
          type="search"
          role="combobox"
          className={styles.input}
          placeholder="Search gear, brands, species…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setOpen(false), BLUR_CLOSE_MS);
          }}
          onKeyDown={handleKeyDown}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open && hasSuggestions ? LIST_ID : undefined}
          aria-activedescendant={activeIndex >= 0 ? `${LIST_ID}-option-${activeIndex}` : undefined}
          autoComplete="off"
        />
        {query && (
          <button
            type="button"
            className={styles.clear}
            onClick={clearInput}
            aria-label="Clear search"
          >
            <HiOutlineX aria-hidden="true" />
          </button>
        )}
        <button className={styles.submit} type="submit" aria-label="Submit search">
          <HiSearch aria-hidden="true" />
        </button>
      </div>
      <DesktopSearchDropdown
        isOpen={open}
        query={query}
        suggestions={suggestions}
        showSuggestions={hasSuggestions}
        activeIndex={activeIndex}
        listId={LIST_ID}
        recentSearches={recentSearches}
        onSelectSuggestion={handleSelectSuggestion}
        onSelectRecentSearch={handleSelectRecent}
        onRemoveRecentSearch={removeRecentSearch}
        onClearRecentSearches={clearRecentSearches}
        onSelectCategory={handleSelectCategory}
      />
    </form>
  );
}
