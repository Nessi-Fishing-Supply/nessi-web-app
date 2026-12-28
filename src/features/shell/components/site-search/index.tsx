'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { HiSearch, HiOutlineX } from 'react-icons/hi';
import Button from '@/components/controls/button';
import { useAutocomplete } from '@/features/listings/hooks/use-autocomplete';
import { useRecentSearches } from '@/features/listings/hooks/use-recent-searches';
import type { AutocompleteSuggestion } from '@/features/listings/types/search';
import type { ListingCategory } from '@/features/listings/types/listing';
import { useDeferredMount } from '@/features/shell/hooks/use-deferred-mount';
import useShellStore from '@/features/shell/stores/shell-store';
import styles from './site-search.module.scss';

// The suggestions popup (recent searches, the quick categories, the suggestion list) is closed
// on every first paint, so its code is split out of the JavaScript every page loads first
// (about 2 KB gzip). `loadDropdown` warms the same chunk once the browser
// is idle, or at once when the field is first used, so the popup is there by the time it is
// asked for; until then the popup's wrapper is simply empty.
const loadDropdown = () => import('@/features/listings/components/desktop-search-dropdown');
const DesktopSearchDropdown = dynamic(
  () => import('@/features/listings/components/desktop-search-dropdown'),
  { ssr: false },
);

export interface SiteSearchProps {
  className?: string;
}

const INPUT_ID = 'site-search';
const LIST_ID = 'desktop-search-suggestions';
/** Id for the recents/categories popup, so the combobox always has something valid to control. */
const DROPDOWN_ID = 'site-search-dropdown';
/** Id of the expanded field row, referenced by the toggle's aria-controls. */
const ROW_ID = 'site-search-row';

// Matched by marker attribute, not by identity with `formRef` or `form.contains(node)`: under
// happy-dom both answer wrongly for descendants of the <form> (the node is reachable by query but
// is not "inside" the ref'd element), so the unit tests could not tell inside from outside. There
// is exactly one site search per page, so the marker is unambiguous.
function isInside(node: Node | null): boolean {
  return node instanceof Element && node.closest('[data-site-search]') !== null;
}

/**
 * TopBar search. Below lg: a 44x44 icon toggle that discloses the DS's parchment field row on
 * activation (phones keep the icon and the overlay). At lg and up: the same field, always
 * visible in the bar, with the toggle gone (the 2026-11 audit's T9: a desktop header with a
 * search icon where every marketplace has a search field).
 *
 * One <form role="search"> serves both, and the field row is always in the DOM — CSS decides
 * whether it is shown (`display: none` below lg until the toggle expands it, a static bar item at
 * lg), never `window.innerWidth`, so there is exactly one search landmark and no hydration
 * mismatch. The expanded row below lg is an overlay (position: absolute, anchored to the sticky
 * TopBar) rather than a push — it must never change the bar's effective height, because
 * --shell-top-inset and every sticky column pinned to it are derived from the 56px bar alone.
 */
export default function SiteSearch({ className }: SiteSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  // Set by expand() so the focus it triggers does not itself open the suggestions popup.
  const suppressFocusOpen = useRef(false);
  const [expanded, setExpanded] = useState(false);
  // `/search` publishes the query it is showing (the shell never reads the URL itself — see
  // shell CLAUDE.md), so the field shows it and follows Back/Forward and Browse's own box.
  const publishedQuery = useShellStore.use.searchQuery();
  const [query, setQuery] = useState(publishedQuery);
  const [prevPublished, setPrevPublished] = useState(publishedQuery);
  if (prevPublished !== publishedQuery) {
    setPrevPublished(publishedQuery);
    setQuery(publishedQuery);
  }
  const [activeIndex, setActiveIndex] = useState(-1);
  const [open, setOpen] = useState(false);

  const { recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches } =
    useRecentSearches();
  const { data: suggestions = [] } = useAutocomplete(query);
  const hasSuggestions = suggestions.length > 0 && query.length >= 2;

  const dropdownWanted = useDeferredMount(open || expanded);
  useEffect(() => {
    if (dropdownWanted) void loadDropdown();
  }, [dropdownWanted]);

  /**
   * Retracts the row (and any open suggestions popup). Focus is handed back to the
   * toggle only when it was already somewhere inside the form at the moment of the
   * call — an outside click, or a route change this component did not itself
   * cause, must never steal focus from wherever it actually went.
   */
  const collapse = useCallback((options?: { restoreFocus?: boolean }) => {
    const restore = options?.restoreFocus ?? !!isInside(document.activeElement);
    setExpanded(false);
    setOpen(false);
    setActiveIndex(-1);
    if (restore) {
      toggleRef.current?.focus();
      // At lg the toggle is display:none and refuses focus, which would leave the caret blinking
      // in a field the user just submitted or dismissed. Let go of it instead.
      if (document.activeElement === inputRef.current) inputRef.current?.blur();
    }
  }, []);

  const expand = () => {
    // Opening the row must not also open the suggestions popup. expand() focuses the
    // input, onFocus opened the popup, and Escape then spent its first press dismissing
    // something the user never asked for — so leaving felt like it took two presses. The
    // DS mock shows this row with a placeholder and no popup, which is also the calmer
    // thing to look at. Typing or re-focusing still opens it.
    suppressFocusOpen.current = true;

    // flushSync + a synchronous focus call, both inside the same user-activation
    // task as the click, is what makes iOS show the keyboard on the first tap
    // (the SearchPill trick, moved here now that the pill lives in this toggle).
    flushSync(() => setExpanded(true));
    inputRef.current?.focus();
    // focus() dispatches synchronously, so onFocus has already seen the flag by now. Clearing it
    // here, rather than only inside onFocus, means a focus event that never fires (the row refused
    // focus) cannot leave the flag armed to swallow the user's next real focus.
    suppressFocusOpen.current = false;
  };

  const handleToggleClick = () => {
    if (expanded) {
      collapse({ restoreFocus: true });
    } else {
      expand();
    }
  };

  // A route change this component did not itself trigger (a different nav link,
  // the browser back button, a programmatic redirect) must still retract an
  // expanded row left open behind it — but per the rule above, only ever restore
  // focus to the toggle when focus was already inside this form when it happened.
  const skipNextPathnameEffect = useRef(true);
  useEffect(() => {
    if (skipNextPathnameEffect.current) {
      skipNextPathnameEffect.current = false;
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- collapse() resets the row and refocuses the toggle in response to a router navigation this component did not cause
    if (expanded || open) collapse();
    // Deliberately only [pathname]: `expanded`, `open` and `collapse` are read from the
    // closure captured at the latest render, which is exactly the state right
    // before this navigation — re-running on every `expanded` toggle too would
    // fire this on expand/collapse itself, not just on route change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;

    const term =
      activeIndex >= 0 && suggestions[activeIndex] ? suggestions[activeIndex].term : query.trim();

    addRecentSearch(term);
    router.push(`/search?q=${encodeURIComponent(term)}`);
    collapse({ restoreFocus: true });
  };

  // Escape lives on the FORM, not the input. Tab order inside the open row runs
  // Clear -> Submit -> the dropdown's own buttons, and a handler bound to the input
  // never sees a key pressed on any of them — a keyboard user who tabbed in had no way
  // out at all. Bound here it still catches the input's own presses by bubbling.
  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Escape') return;
    // preventDefault() first and unconditionally on BOTH stages. A native
    // <input type="search"> clears itself on Escape, which fires onChange and reopens
    // the popup; stage 2 needs it too, since the field still holds a value.
    e.preventDefault();
    if (open) {
      // Stage 1: dismiss the suggestions, keep the row open, focused and populated. Focus moves
      // to the input FIRST: from a chip inside the dropdown, closing it unmounted the focused
      // chip and dropped focus to <body> (audit A-N7).
      inputRef.current?.focus();
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    // Stage 2: retract the row and hand focus back to the toggle.
    collapse({ restoreFocus: true });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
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
    collapse({ restoreFocus: true });
  };

  const handleSelectCategory = (category: ListingCategory) => {
    router.push(`/search?category=${category}`);
    collapse({ restoreFocus: true });
  };

  const handleSelectRecent = (term: string) => {
    router.push(`/search?q=${encodeURIComponent(term)}`);
    setQuery(term);
    collapse({ restoreFocus: true });
  };

  const clearInput = () => {
    setQuery('');
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  // On the FORM, not the input: focusout bubbles, so Tab from the last quick-category button out
  // into the page closes the popup too (it used to stay open once focus had entered it).
  const handleBlur = (e: React.FocusEvent<HTMLFormElement>) => {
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
    if (isInside(next)) return;
    setOpen(false);
  };

  // The blur handler above (deliberately) cannot dismiss on a null relatedTarget,
  // because Chrome reports that for plenty of genuinely-inside interactions too
  // (see handleBlur). That means it was ALSO this popup's only outside-dismiss
  // path — clicking a non-focusable area (body, a heading, whitespace) fires
  // focusout with relatedTarget === null, hits the blur guard above, and used to
  // leave the popup open with focus stranded on <body>. A real outside click
  // always fires mousedown first, so that is the actual dismiss signal — and now
  // that the whole row can retract, it also collapses the row, not just the
  // popup. It deliberately does NOT restore focus: the click already went
  // somewhere else, and pulling focus back here would steal it.
  useEffect(() => {
    // `open` as well as `expanded`: at lg the row is never "expanded", but the suggestions popup
    // still has to close when the user clicks away from it.
    if (!expanded && !open) return;
    const onMouseDown = (event: Event) => {
      if (isInside(event.target as Node)) return;
      collapse({ restoreFocus: false });
    };
    // pointerdown as well: a pen or touch press does not always fire mousedown.
    document.addEventListener('pointerdown', onMouseDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('pointerdown', onMouseDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [expanded, open, collapse]);

  return (
    <form
      ref={formRef}
      onBlur={handleBlur}
      className={`${styles.form} ${className ?? ''}`}
      role="search"
      data-site-search=""
      aria-label="Site Search"
      onKeyDown={handleFormKeyDown}
      onSubmit={handleSubmit}
    >
      <Button
        ref={toggleRef}
        iconOnly
        variant="quiet"
        className={styles.toggle}
        ariaLabel="Search"
        aria-expanded={expanded}
        aria-controls={ROW_ID}
        onClick={handleToggleClick}
      >
        <HiSearch aria-hidden="true" />
      </Button>
      {/* Always mounted; see the component comment. `data-expanded` is the phone disclosure state
          and means nothing at lg, where the row is simply part of the bar. */}
      <div id={ROW_ID} className={styles.row} data-expanded={expanded ? 'true' : 'false'}>
        <div className={styles.inner}>
          <label htmlFor={INPUT_ID} className="sr-only">
            Search Fishing Gear
          </label>
          {/* One magnifier, and it is the submit button: it is last in the markup (so Tab goes
              field, clear, search) and is ordered first by the stylesheet. The field used to carry
              a decorative magnifier on the left and this button on the right, two of the same
              glyph in one pill. */}
          <div className={styles.field}>
            <input
              ref={inputRef}
              id={INPUT_ID}
              type="search"
              role="combobox"
              className={styles.input}
              placeholder="Search gear, brands, sellers…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(-1);
                setOpen(true);
              }}
              onFocus={() => {
                if (suppressFocusOpen.current) {
                  suppressFocusOpen.current = false;
                  return;
                }
                setOpen(true);
              }}
              onKeyDown={handleKeyDown}
              aria-autocomplete="list"
              aria-haspopup={hasSuggestions ? 'listbox' : 'dialog'}
              aria-expanded={open}
              aria-controls={open ? (hasSuggestions ? LIST_ID : DROPDOWN_ID) : undefined}
              aria-activedescendant={
                activeIndex >= 0 ? `${LIST_ID}-option-${activeIndex}` : undefined
              }
              autoComplete="off"
            />
            {query && (
              <Button
                iconOnly
                variant="quiet"
                className={styles.clear}
                onClick={clearInput}
                ariaLabel="Clear Search"
              >
                <HiOutlineX aria-hidden="true" />
              </Button>
            )}
            <Button
              iconOnly
              variant="quiet"
              className={styles.submit}
              type="submit"
              ariaLabel="Submit Search"
            >
              <HiSearch aria-hidden="true" />
            </Button>
          </div>
          {open && (
            // Non-modal popup (no scrim, no Tab trap — Escape above already closes
            // it and leaves focus on the input). Its own id/role give the
            // combobox a valid aria-controls target even when there are no
            // suggestions to render the LIST_ID listbox for.
            <div id={DROPDOWN_ID} role="dialog" aria-label="Search Suggestions">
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
        </div>
      </div>
    </form>
  );
}
