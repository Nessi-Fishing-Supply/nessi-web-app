'use client';

import React, { useEffect, useRef, useState } from 'react';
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
/** Id for the recents/categories popup, so the combobox always has something valid to control. */
const DROPDOWN_ID = 'site-search-dropdown';

/**
 * md+ inline search combobox on the green bar. Behaviour is the former Navbar
 * form (handleSearchSubmit, handleSearchKeyDown, handleSearchSelect and the
 * role="search" form in navbar/index.tsx) moved verbatim; only the styling is new.
 */
export default function SiteSearch({ className }: SiteSearchProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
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
    if (e.key === 'Escape') {
      // A native <input type="search"> clears itself on Escape. That fires onChange, which
      // reopens the popup, so the first Escape looked like it did nothing and the user had to
      // press it twice. Suppressing the native clear also matches the ARIA combobox pattern:
      // Escape dismisses the popup first; clearing the value is a separate, later action.
      e.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (!hasSuggestions) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev >= suggestions.length - 1 ? 0 : prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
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

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const next = e.relatedTarget as Node | null;
    // Chrome fires focusout with relatedTarget === null when focus lands on
    // <body> for reasons that never actually leave the field — clicking the
    // dropdown's own padding, dragging its scrollbar, switching windows. Treat
    // that as still-inside rather than closing the popup out from under it.
    if (!next) return;
    // Every dropdown control (recents, clear-all, quick categories, the
    // suggestion listbox) lives inside this same <form>, so tabbing from the
    // input into any of them must not close it — only close once focus
    // actually leaves the form.
    if (e.currentTarget.form?.contains(next)) return;
    setOpen(false);
  };

  // The blur handler above (deliberately) cannot dismiss on a null relatedTarget,
  // because Chrome reports that for plenty of genuinely-inside interactions too
  // (see handleBlur). That means it was ALSO this popup's only outside-dismiss
  // path — clicking a non-focusable area (body, a heading, whitespace) fires
  // focusout with relatedTarget === null, hits the blur guard above, and used to
  // leave the popup open with focus stranded on <body>. A real outside click
  // always fires mousedown first, so that is the actual dismiss signal.
  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent) => {
      if (formRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [open]);

  return (
    <form
      ref={formRef}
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
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          aria-autocomplete="list"
          aria-haspopup={hasSuggestions ? 'listbox' : 'dialog'}
          aria-expanded={open}
          aria-controls={open ? (hasSuggestions ? LIST_ID : DROPDOWN_ID) : undefined}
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
      {open && (
        // Non-modal popup (no scrim, no Tab trap — Escape above already closes
        // it and leaves focus on the input). Its own id/role give the
        // combobox a valid aria-controls target even when there are no
        // suggestions to render the LIST_ID listbox for.
        <div
          id={DROPDOWN_ID}
          role="dialog"
          aria-label="Search suggestions"
          className={styles.dropdownWrapper}
        >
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
        </div>
      )}
    </form>
  );
}
