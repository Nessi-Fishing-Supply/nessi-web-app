'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { HiOutlineSearch, HiOutlineSearchCircle, HiX } from 'react-icons/hi';
import Button from '@/components/controls/button';
import Container from '@/components/layout/container';
import EmptyState from '@/components/layout/empty-state';
import RecentSearches from '@/features/listings/components/recent-searches';
import FilteredResults from '@/features/listings/components/results-grid/filtered-results';
import { useRecentSearches } from '@/features/listings/hooks/use-recent-searches';
import { useSearchFilters, type HistoryMode } from '@/features/listings/hooks/use-search-filters';
import { useTrackSearchSuggestion } from '@/features/listings/hooks/use-search';
import useShellStore from '@/features/shell/stores/shell-store';
import styles from './browse-search.module.scss';
import { countLabel } from '@/features/shared/utils/format';

/**
 * The line above the grid. Singular matters, and it is a live region: "1 results" would be read
 * aloud on any search that matches once.
 */
export function describeSearchCount(total: number, query: string): string {
  return countLabel(total, query ? 'result' : 'listing');
}

/** Long enough that a normal typing rhythm makes one request, short enough to feel live. */
const DEBOUNCE_MS = 250;

/**
 * How long a search navigation may stay in flight before the next one is sent anyway. Far longer
 * than a search takes to land; it only exists so a navigation that fails cannot block the field.
 */
const NAVIGATION_TIMEOUT_MS = 5000;

/** Below this the query cannot match: autocomplete and full-text search both need two characters. */
const MIN_QUERY = 2;

/**
 * The whole of `/search`, in one component.
 *
 * It replaces a page that branched server-side between two entirely different components —
 * `BrowseLanding` when there was no `q`, `SearchResults` when there was. Same route, two pages,
 * which is exactly why searching read as a navigation:
 *
 *   "When I click the search bar why is an entire new modal opening? ... And why do the search
 *    results show up on a different page? They should just populate on the search page."
 *
 * So: a real field, not a button that opens an overlay; results that take over from the recents
 * and category tiles in place; and the URL still carrying `?q=` so a search stays linkable.
 *
 * The overlay is untouched and still right for the TopBar on every OTHER route, where the page has
 * no field of its own.
 *
 * With nothing typed and no filter set it lists every active listing, newest first, under the
 * category tiles: the same grid, count, sort, filters and Load more a search gets.
 */
interface BrowseSearchProps {
  /**
   * The "Shop by category" tiles. A server component (it reads which categories have stock), so
   * the page renders it and hands it in: a client component cannot render an async one itself.
   */
  categoryTiles?: ReactNode;
}

export default function BrowseSearch({ categoryTiles }: BrowseSearchProps) {
  const { filters, setFilter, removeFilter } = useSearchFilters();
  const { recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches } =
    useRecentSearches();
  const trackSuggestion = useTrackSearchSuggestion();
  const inputId = useId();

  /**
   * The field is local state and the URL is the query.
   *
   * Typing updates the field immediately and the URL on a debounce, so the input never waits on a
   * round trip and the address bar never collects a history entry per keystroke.
   */
  const [draft, setDraft] = useState(filters.q ?? '');
  const [fieldFocused, setFieldFocused] = useState(false);
  const hasTracked = useRef(false);

  // Back/forward and a tile click both change the URL from outside this field; follow them.
  const [prevQ, setPrevQ] = useState(filters.q);
  if (prevQ !== filters.q) {
    setPrevQ(filters.q);
    setDraft(filters.q ?? '');
  }

  /**
   * History. A search is a place Back should return to, so the first change typed over a committed
   * query pushes an entry; the rest of that typing replaces it (no entry per keystroke), and
   * Enter commits it, so the next search pushes again. A query that arrives from outside this
   * field — Back/Forward, the TopBar, a tile — is committed too.
   *
   * One navigation at a time. Next writes the history entry when a navigation's transition
   * commits, from the state that commits, so a second `router.push` issued before the first lands
   * supersedes it and only one entry is written: "penn" Enter, "reel" Enter in quick succession
   * left Back skipping "penn". A write made while ours is still in flight waits in `queued` and is
   * sent once the URL shows the first one (a queued push stays a push if typing then replaces it).
   *
   * `lastWritten` is where the URL is or is about to be. Writes compare against it, not against
   * `filters.q`, because the debounce timer runs a closure from an earlier render whose
   * `filters.q` can be stale, which used to push a search Enter had already pushed.
   */
  const livePushed = useRef(false);
  const lastWritten = useRef<string | undefined>(filters.q);
  const inFlight = useRef(false);
  const queued = useRef<{ q: string; history: HistoryMode } | null>(null);
  const stuckTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const send = (next: string, history: HistoryMode) => {
    inFlight.current = true;
    // A navigation that never lands (a failed request) must not hold every later search hostage.
    clearTimeout(stuckTimer.current);
    stuckTimer.current = setTimeout(flushQueue, NAVIGATION_TIMEOUT_MS);
    if (next.length === 0) removeFilter('q', undefined, history);
    else setFilter('q', next, history);
  };

  function flushQueue() {
    inFlight.current = false;
    clearTimeout(stuckTimer.current);
    const waiting = queued.current;
    queued.current = null;
    // Skip a queued search the URL already shows (it was typed back to what landed).
    if (waiting && waiting.q !== (filters.q ?? '')) send(waiting.q, waiting.history);
  }

  const writeQuery = (next: string) => {
    if (next === (lastWritten.current ?? '')) return;
    const history: HistoryMode = livePushed.current ? 'replace' : 'push';
    livePushed.current = true;
    lastWritten.current = next || undefined;
    if (inFlight.current) {
      const merged = queued.current?.history === 'push' ? 'push' : history;
      queued.current = { q: next, history: merged };
      return;
    }
    send(next, history);
  };

  useEffect(() => {
    if (inFlight.current) {
      // A navigation landed: send whatever was submitted meanwhile.
      flushQueue();
      if (inFlight.current) return;
    }
    if (filters.q !== lastWritten.current) {
      livePushed.current = false;
      lastWritten.current = filters.q;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.q]);

  useEffect(() => () => clearTimeout(stuckTimer.current), []);

  useEffect(() => {
    const next = draft.trim();
    if (next === (filters.q ?? '')) return;

    const timer = setTimeout(() => {
      if (next.length === 0 || next.length >= MIN_QUERY) writeQuery(next);
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = draft.trim();
    if (next.length === 0 || next.length >= MIN_QUERY) writeQuery(next);
    livePushed.current = false;
  };

  const query = filters.q ?? '';

  // The TopBar field shows the query this page is showing. The shell does not read the URL (only
  // AuthQueryListener may), so the page that owns `?q=` hands it over through the shell store.
  const setSearchQuery = useShellStore.use.setSearchQuery();
  useEffect(() => {
    setSearchQuery(query);
  }, [query, setSearchQuery]);
  useEffect(() => () => setSearchQuery(''), [setSearchQuery]);

  useEffect(() => {
    hasTracked.current = false;
  }, [query]);

  useEffect(() => {
    if (query.length >= MIN_QUERY && !hasTracked.current) {
      trackSuggestion.mutate(query);
      addRecentSearch(query);
      hasTracked.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  // Recent searches are a way to start a search, so they drop down from the empty field while it
  // has focus rather than standing between the page title and the gear.
  const showRecents = fieldFocused && draft.length === 0 && recentSearches.length > 0;

  return (
    /* A Container, not a hand-rolled gutter: the results share the measure of every other page. */
    <Container className={styles.root}>
      <h1 className={styles.title}>{query ? `Results for “${query}”` : 'Browse gear'}</h1>

      {/* Hidden at lg, where the TopBar's always-visible field is the search and shows this query. */}
      <form className={styles.field} onSubmit={handleSubmit}>
        <HiOutlineSearch className={styles.fieldIcon} aria-hidden="true" />
        <label className="sr-only" htmlFor={inputId}>
          Search gear, brands and sellers
        </label>
        <input
          id={inputId}
          type="search"
          className={styles.input}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={() => setFieldFocused(true)}
          onBlur={() => setFieldFocused(false)}
          placeholder="Search gear, brands, sellers…"
          autoComplete="off"
          enterKeyHint="search"
        />
        {draft ? (
          <Button
            iconOnly
            variant="quiet"
            className={styles.clear}
            onClick={() => setDraft('')}
            ariaLabel="Clear search"
            icon={<HiX aria-hidden="true" />}
          />
        ) : null}
        {showRecents ? (
          <div className={styles.recents}>
            <RecentSearches
              searches={recentSearches}
              onSelect={(term) => setDraft(term)}
              onRemove={removeRecentSearch}
              onClearAll={clearRecentSearches}
            />
          </div>
        ) : null}
      </form>

      {/* The ways in stay above the gear while nothing narrows it; once a search or a filter is
          doing the narrowing they would only push the results down. */}
      {categoryTiles && !query ? (
        <section className={styles.categories} aria-labelledby={`${inputId}-categories`}>
          <h2 id={`${inputId}-categories`} className={styles.railTitle}>
            Shop by category
          </h2>
          {categoryTiles}
        </section>
      ) : null}

      {/* Every active listing, newest first, when nothing is typed: Browse is the page that lists
          everything for sale (audit B4). A query or a filter narrows the same grid in place. */}
      <section aria-label={query ? `Results for ${query}` : 'All gear'}>
        <FilteredResults
          describeCount={describeSearchCount}
          empty={(failed) =>
            failed ? (
              /* Never offers a query back: the old copy suggested "reel" even when "reel" was
                 the search that had just come up empty. */
              <EmptyState
                headingLevel={3}
                icon={<HiOutlineSearchCircle />}
                message={`Nothing turned up for “${failed}”`}
                description="Check the spelling, try fewer words, or clear the search to see everything listed."
                ctaLabel="Clear search"
                onCtaClick={() => setDraft('')}
              />
            ) : (
              <EmptyState
                headingLevel={3}
                icon={<HiOutlineSearchCircle />}
                message="No gear listed right now"
                description="New gear lands most days, so check back soon."
              />
            )
          }
        />
      </section>
    </Container>
  );
}
