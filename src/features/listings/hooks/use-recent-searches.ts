'use client';

import { useCallback, useSyncExternalStore } from 'react';

export const RECENT_SEARCHES_STORAGE_KEY = 'nessi-recent-searches';
/** Window CustomEvent fired after every write so every hook instance (overlay, combobox, landing) re-reads. */
export const RECENT_SEARCHES_EVENT = 'nessi:recent-searches';
export const MAX_RECENT_SEARCHES = 5;

const EMPTY: string[] = Object.freeze([]) as unknown as string[];

// Module-level snapshot cache: React requires getSnapshot to return the same reference until the store changes,
// so we re-parse only when the raw localStorage string differs from the last read.
let cachedRaw: string | null | undefined;
let cachedParsed: string[] = EMPTY;

function readRaw(): string | null {
  try {
    return localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parse(raw: string | null): string[] {
  if (!raw) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    return parsed.filter((term): term is string => typeof term === 'string');
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): string[] {
  const raw = readRaw();
  if (raw === cachedRaw) return cachedParsed;
  cachedRaw = raw;
  cachedParsed = parse(raw);
  return cachedParsed;
}

function getServerSnapshot(): string[] {
  return EMPTY;
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(RECENT_SEARCHES_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(RECENT_SEARCHES_EVENT, onChange);
  };
}

function write(items: string[]) {
  try {
    if (items.length === 0) {
      localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
    } else {
      localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Storage unavailable (private mode / quota) — subscribers simply keep the last snapshot
  }
  window.dispatchEvent(new CustomEvent(RECENT_SEARCHES_EVENT));
}

export function useRecentSearches() {
  const recentSearches = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const addRecentSearch = useCallback((term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    const filtered = getSnapshot().filter((t) => t.toLowerCase() !== trimmed.toLowerCase());
    write([trimmed, ...filtered].slice(0, MAX_RECENT_SEARCHES));
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    write(getSnapshot().filter((t) => t !== term));
  }, []);

  const clearRecentSearches = useCallback(() => {
    write([]);
  }, []);

  return { recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches };
}
