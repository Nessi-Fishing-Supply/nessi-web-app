# Step 3: Browse landing + dead links + search keyboard

Part of `../2026-09-02-redesign-sp1-navigation-shell.md` (read its Global Constraints and Execution rules first; the interface contract is `contract.md` in this folder). Spec: `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md` §9 step 3.

Step 3 gives the Browse tab a real destination and removes every dead end the shell will point at: `/search` stops redirecting to `/` and renders a new `BrowseLanding` (h1, `SearchPill`, shared recent searches, 10 category link tiles) when there is no `q` and no filter; `/listings` → `/search`, `/register` → `/?register=true` (interim until step 4's `SellCta`), the cart's `/auth/login` link and the `MessageButton`/`FollowButton` guest toasts all become `useAuthModalStore.getState().openLogin()`. The search surfaces become keyboard-accessible (`RecentSearches`/`SearchQuickCategories` activate on `onClick` with `onMouseDown` prevented; the overlay input is a labelled `role="combobox"` with `id=SEARCH_OVERLAY_INPUT_ID`, the form is a `role="search"` landmark, the clear button is 44×44). Every task lands independently green: no layout or routing change touches the Navbar, the shell stores from step 2 are only read/written through their public actions, and the app keeps working after each commit.

**Produces:** SEARCH_OVERLAY_INPUT_ID — src/features/listings/constants/search.ts (value 'search-overlay-input'); SearchPill (default export) + SearchPillProps { tone?: 'light' | 'dark'; className?: string } — src/features/shell/components/search-pill/index.tsx (button aria-label="Search", data-tone attribute, flushSync openSearch + synchronous focus of #search-overlay-input); BrowseLanding (default export) — src/features/listings/components/browse-landing/index.tsx (<div> root, one <h1>Browse</h1>, SearchPill, RecentSearches, <ul aria-label="Categories"> of 10 /category/{value} links; never <main>); SearchOverlay DOM contract — src/features/listings/components/search-overlay/index.tsx: input id=search-overlay-input, role=combobox, aria-expanded, sr-only label 'Search fishing gear'; <form role="search" aria-label="Site search">; 44×44 clear button (props { isOpen, onClose } unchanged); RecentSearches / SearchQuickCategories — onClick activation with onMouseDown preventDefault (props unchanged) — src/features/listings/components/recent-searches/index.tsx, src/features/listings/components/search-quick-categories/index.tsx; /search route contract — src/app/(frontend)/search/page.tsx: q.length === 1 → redirect('/search'); no q and no filter param → <BrowseLanding/>; otherwise <Suspense><SearchResults/></Suspense>; FILTER_KEYS = category, condition, price_min, price_max, location_state, free_shipping, species, listing_type; Guest gates now open the login modal: src/app/(frontend)/cart/cart-page.tsx ('Sign In to Checkout' <Button>), src/features/messaging/components/message-button/index.tsx, src/features/follows/components/follow-button/index.tsx; Dead links removed: orders-page.tsx / watchlist-page.tsx → /search; sell/page.tsx → /?register=true (interim; step 4 swaps in <SellCta/>); Tests: search-overlay, recent-searches, search-quick-categories, search-pill, browse-landing, search/page, dashboard/watchlist, dashboard/orders, cart/cart-page, message-button, follow-button **tests**

**Consumes:** useShellStore (default export, @/features/shell/stores/shell-store — step 2): getState().openSearch(), getState().searchOverlayOpen, getState().reset(); useAuthModalStore (default export, @/features/shell/stores/auth-modal-store — step 2): getState().openLogin(opts?), getState().modal, getState().reset(); Navbar renders <SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch}/> driven by useShellStore (step 2) — the SearchPill relies on it; AuthQueryListener handling ?register=true (step 2) — target of the interim /sell link; useRecentSearches(): { recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches } — @/features/listings/hooks/use-recent-searches (step 1 useSyncExternalStore rewrite; storage key 'nessi-recent-searches' unchanged); LISTING_CATEGORIES — @/features/listings/constants/category; RecentSearches, SearchQuickCategories, Autocomplete, DesktopSearchDropdown — src/features/listings/components/\*; useAutocomplete → getAutocompleteSuggestions — @/features/listings/services/search; Button({ style, onClick }) — @/components/controls/button; useGuestCart / STORAGE_KEY 'nessi_cart' — @/features/cart/hooks/use-guest-cart, @/features/cart/utils/guest-cart; useContextStore — @/features/context/stores/context-store; useCreateThread → createThread — @/features/messaging/services/messaging; useFollowStatus / useFollowerCount / useFollowToggle → getFollowStatus, getFollowerCount, followTarget, unfollowTarget — @/features/follows/services/follow; useWatchlist → getWatchedListings — @/features/watchlist/services/watchlist; useOrders → getOrders — @/features/orders/services/order; SlidePanel (reads window.matchMedia at render) — @/components/layout/slide-panel; SearchResults — src/app/(frontend)/search/search-results.tsx (already handles a missing q)

---

# Step 3 — Browse landing + dead links + search keyboard

**Prerequisites (merged to `main` before starting):** step 1 (`useRecentSearches` on `useSyncExternalStore`, key `nessi-recent-searches` unchanged) and step 2 (`src/features/shell/stores/shell-store.ts` with `openSearch()/closeSearch()/searchOverlayOpen/reset()`, `src/features/shell/stores/auth-modal-store.ts` with `openLogin(opts?)/modal/reset()`, `AuthQueryListener` handling `?register=true`, and the Navbar rendering `<SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch} />` from the shell store).

**Conventions for every task:** kebab-case files; components = folder with `index.tsx` + `{name}.module.scss` + `__tests__/index.test.tsx`; SCSS is mobile-first with `@use '@/styles/mixins/breakpoints' as *;` and tokens only (real families: `--spacing-50…1200`, `--font-size-100…1500`, `--font-weight-300…700`, `--line-height-100…500`, `--letter-spacing-100…500`, `--radius-100…800|circle`, `--duration-100…500`, `--easing-out|in|spring|linear`, `--min-touch-target`, `--height-input`, `--surface-page|raised|overlay|sunken|nav`, `--color-*`); no `<main>` in pages; no `router.back()`. Tests: `/// <reference types="@testing-library/jest-dom" />`, `cleanup()` + `vi.clearAllMocks()` in `beforeEach`, `fireEvent`, real Zustand stores driven with `getState().reset()`. Line numbers below are from the current files on `main` (a5c58b6 + spec commit); step 1 only touched z-index lines in `search-overlay.module.scss`, so re-locate by selector if a number drifted. Append the session's `Co-Authored-By` trailer to every commit.

Order: 3.1 → 3.2 → 3.3 → 3.4 → 3.5 → 3.6 → 3.7 → 3.8 → 3.9 → 3.10 → 3.11 → 3.12. The app compiles and `pnpm test:run` is green after each task.

---

### Task 3.1: `SEARCH_OVERLAY_INPUT_ID` + accessible SearchOverlay input (label, combobox, `role="search"`, 44px clear)

**Files:**

- Create: `src/features/listings/constants/search.ts`
- Modify: `src/features/listings/components/search-overlay/index.tsx:3-14` (imports) and `:181-212` (form + input)
- Modify: `src/features/listings/components/search-overlay/search-overlay.module.scss` — the `.input` rule and the `.clearButton` rule. **Anchor on the selector names, not line numbers:** step 1 (commit `99fdda9`) shifted this file by one line, so the `82-106` / `108-132` ranges this plan was written against are stale. `.input` now begins at line 83 and `.clearButton` at 109 — re-check before editing rather than trusting either number.
- Test: `src/features/listings/components/search-overlay/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `SearchOverlay({ isOpen: boolean; onClose: () => void })` (existing, props unchanged); `useAutocomplete(query)` → `getAutocompleteSuggestions` from `@/features/listings/services/search`; `useRecentSearches()` (step 1, storage key `'nessi-recent-searches'`); `RecentSearches`, `SearchQuickCategories`, `Autocomplete` (existing).
- Produces: `export const SEARCH_OVERLAY_INPUT_ID = 'search-overlay-input'` in `src/features/listings/constants/search.ts`; the overlay input renders `id={SEARCH_OVERLAY_INPUT_ID}`, `role="combobox"`, `aria-expanded`, an sr-only `<label htmlFor>` "Search fishing gear"; the form is `<form role="search" aria-label="Site search">`; the clear button is 44×44 (consumed by `SearchPill` in 3.4 and `SiteSearch`/`TopBar` in step 7).

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/listings/components/search-overlay/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { SEARCH_OVERLAY_INPUT_ID } from '@/features/listings/constants/search';
import SearchOverlay from '../index';

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
}));

// Mock the service (not the hook we own) so useAutocomplete never hits the network
const getAutocompleteSuggestions = vi.hoisted(() => vi.fn());
vi.mock('@/features/listings/services/search', () => ({
  getAutocompleteSuggestions,
  searchListings: vi.fn(),
  trackSearchSuggestion: vi.fn(),
}));

// RECENT_SEARCHES_STORAGE_KEY — unchanged by the step-1 rewrite of useRecentSearches
const RECENT_KEY = 'nessi-recent-searches';

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  getAutocompleteSuggestions.mockResolvedValue([]);
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

describe('SearchOverlay', () => {
  it('renders nothing when closed', () => {
    render(<SearchOverlay isOpen={false} onClose={vi.fn()} />, { wrapper: createWrapper() });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('labels the input, types it as a combobox and exposes a search landmark', () => {
    render(<SearchOverlay isOpen onClose={vi.fn()} />, { wrapper: createWrapper() });

    const input = screen.getByRole('combobox', { name: 'Search fishing gear' });
    expect(input).toHaveAttribute('id', SEARCH_OVERLAY_INPUT_ID);
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveAttribute('aria-autocomplete', 'list');

    expect(screen.getByRole('search', { name: 'Site search' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeInTheDocument();
  });

  it('shows a named clear button once there is text and clears the input on click', () => {
    render(<SearchOverlay isOpen onClose={vi.fn()} />, { wrapper: createWrapper() });
    const input = screen.getByRole('combobox', { name: 'Search fishing gear' });

    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
    fireEvent.change(input, { target: { value: 'r' } });

    const clear = screen.getByRole('button', { name: 'Clear search' });
    fireEvent.click(clear);
    expect(input).toHaveValue('');
  });

  it('navigates to the results and closes when a recent search is clicked', () => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(['trout rod']));
    const onClose = vi.fn();
    render(<SearchOverlay isOpen onClose={onClose} />, { wrapper: createWrapper() });

    fireEvent.click(screen.getByRole('button', { name: 'trout rod' }));

    expect(nav.push).toHaveBeenCalledWith('/search?q=trout%20rod');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('navigates to the category results and closes when a quick category is clicked', () => {
    const onClose = vi.fn();
    render(<SearchOverlay isOpen onClose={onClose} />, { wrapper: createWrapper() });

    fireEvent.click(screen.getByRole('button', { name: 'Rods' }));

    expect(nav.push).toHaveBeenCalledWith('/search?category=rods');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/listings/components/search-overlay`
Expected: FAIL — `Failed to resolve import "@/features/listings/constants/search"` (the constant does not exist yet). After creating only the constant the suite still fails with `Unable to find an accessible element with the role "combobox" and name "Search fishing gear"` and (for the recent-search / category cases) `expected "spy" to be called with arguments: [ '/search?q=trout%20rod' ]` — those two last cases start passing only after Tasks 3.2/3.3 switch the children to `onClick`; that is expected and fine (Steps 4 of 3.2 and 3.3 re-run this file).

- [ ] **Step 3: Write minimal implementation**

`src/features/listings/constants/search.ts` (new):

```ts
/**
 * DOM id of the SearchOverlay's text input.
 *
 * Shared with `SearchPill` (src/features/shell/components/search-pill), which opens the overlay
 * inside `flushSync` and then focuses this element synchronously in the same user-activation
 * task so iOS shows the keyboard on the first tap.
 */
export const SEARCH_OVERLAY_INPUT_ID = 'search-overlay-input';
```

`src/features/listings/components/search-overlay/index.tsx` — imports (lines 3–14) — add one line after line 8 (`import { useRecentSearches } ...`):

```tsx
import { SEARCH_OVERLAY_INPUT_ID } from '../../constants/search';
```

Replace lines 181–201 (the `<form …>` opening through the closing `/>` of the `<input>`) with:

```tsx
        <form
          onSubmit={handleSubmit}
          className={styles.searchForm}
          role="search"
          aria-label="Site search"
        >
          <label htmlFor={SEARCH_OVERLAY_INPUT_ID} className="sr-only">
            Search fishing gear
          </label>
          <div className={styles.inputWrapper}>
            <HiSearch className={styles.searchIcon} aria-hidden="true" />
            <input
              ref={inputRef}
              id={SEARCH_OVERLAY_INPUT_ID}
              type="search"
              role="combobox"
              className={styles.input}
              placeholder="Search fishing gear..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(-1);
              }}
              onKeyDown={handleKeyDown}
              aria-autocomplete="list"
              aria-expanded={showSuggestions}
              aria-controls={showSuggestions ? 'search-overlay-suggestions' : undefined}
              aria-activedescendant={
                activeIndex >= 0 ? `search-overlay-suggestions-option-${activeIndex}` : undefined
              }
              autoComplete="off"
            />
```

(Lines 202–212 — the `{query && (<button … aria-label="Clear search">…)}` block — stay exactly as they are. `type="search"` + `role="combobox"` is what the Navbar's `#site-search` already does and is an allowed role for a list-less text-like input under axe `aria-allowed-role`.)

`src/features/listings/components/search-overlay/search-overlay.module.scss` — replace the `.input` block (lines 82–106) and the `.clearButton` block (lines 108–132). Do **not** touch `.overlay`'s `z-index` (step 1) or the `--color-white` backgrounds (step 7 owns the surface swap):

```scss
.input {
  width: 100%;
  min-height: var(--height-input);
  padding: var(--spacing-300) calc(var(--min-touch-target) + var(--spacing-200)) var(--spacing-300)
    var(--spacing-900);
  border: 1px solid var(--color-neutral-300);
  border-radius: var(--radius-300);
  font-size: var(--font-size-700);
  color: var(--color-neutral-900);
  background-color: var(--color-neutral-100);
  appearance: none;

  &::placeholder {
    color: var(--color-neutral-500);
  }

  &:focus {
    outline: 2px solid var(--color-primary-500);
    outline-offset: calc(var(--focus-ring-offset) * -1);
    background-color: var(--color-white);
  }

  // Remove native clear button in webkit
  &::-webkit-search-cancel-button {
    display: none;
  }
}

.clearButton {
  position: absolute;
  right: var(--spacing-100);
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--min-touch-target);
  height: var(--min-touch-target);
  background: none;
  border: none;
  border-radius: var(--radius-circle);
  cursor: pointer;
  color: var(--color-neutral-500);
  font-size: var(--font-size-750);

  &:hover {
    color: var(--color-neutral-900);
    background-color: var(--color-neutral-200);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/listings/components/search-overlay`
Expected: the first three cases PASS; `recent search is clicked` / `quick category is clicked` still FAIL until 3.2/3.3 (they call `onMouseDown`-only children). Run again after 3.3: 5 passed.

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/listings/constants/search.ts src/features/listings/components/search-overlay && pnpm exec stylelint 'src/features/listings/components/search-overlay/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/listings/constants/search.ts src/features/listings/components/search-overlay
git commit -m "feat(listings): label the search overlay combobox, add role=search and 44px clear"
```

---

### Task 3.2: `RecentSearches` activates on `onClick` (keyboard-safe) with `onMouseDown` prevented

**Files:**

- Modify: `src/features/listings/components/recent-searches/index.tsx:25-27` (Clear all) and `:32-53` (term + remove buttons)
- Test: `src/features/listings/components/recent-searches/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `RecentSearches({ searches: string[]; onSelect(term); onRemove(term); onClearAll() })` (existing props, unchanged).
- Produces: same component; every button now fires its handler from `onClick` (so Enter/Space work — WCAG 2.1.1) and calls `event.preventDefault()` in `onMouseDown` (so the desktop combobox input keeps focus and its 200 ms blur timer never fires before the click). Consumed by `SearchOverlay`, `DesktopSearchDropdown`, `BrowseLanding` (3.5).

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/listings/components/recent-searches/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import RecentSearches from '../index';

const searches = ['trout rod', 'shimano'];

function renderList(overrides: Partial<React.ComponentProps<typeof RecentSearches>> = {}) {
  const props = {
    searches,
    onSelect: vi.fn(),
    onRemove: vi.fn(),
    onClearAll: vi.fn(),
    ...overrides,
  };
  const utils = render(<RecentSearches {...props} />);
  return { ...utils, props };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('RecentSearches', () => {
  it('renders nothing when there are no searches', () => {
    const { container } = renderList({ searches: [] });
    expect(container).toBeEmptyDOMElement();
  });

  it('renders one button per term plus a named remove button', () => {
    renderList();
    expect(screen.getByRole('button', { name: 'trout rod' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'shimano' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Remove trout rod from recent searches' }),
    ).toBeInTheDocument();
  });

  it('selects a term on click (the path Enter/Space take)', () => {
    const { props } = renderList();
    fireEvent.click(screen.getByRole('button', { name: 'trout rod' }));
    expect(props.onSelect).toHaveBeenCalledTimes(1);
    expect(props.onSelect).toHaveBeenCalledWith('trout rod');
  });

  it('prevents the mousedown default (keeps a focused input focused) without selecting', () => {
    const { props } = renderList();
    // fireEvent returns false when preventDefault() was called
    const notCancelled = fireEvent.mouseDown(screen.getByRole('button', { name: 'trout rod' }));
    expect(notCancelled).toBe(false);
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it('removes a term on click and prevents its mousedown default', () => {
    const { props } = renderList();
    const remove = screen.getByRole('button', { name: 'Remove shimano from recent searches' });
    expect(fireEvent.mouseDown(remove)).toBe(false);
    expect(props.onRemove).not.toHaveBeenCalled();
    fireEvent.click(remove);
    expect(props.onRemove).toHaveBeenCalledWith('shimano');
  });

  it('clears all on click', () => {
    const { props } = renderList();
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(props.onClearAll).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/listings/components/recent-searches`
Expected: FAIL — `selects a term on click`: `expected "spy" to be called 1 times, but got 0 times`; `prevents the mousedown default … without selecting`: `expected "spy" to not be called at all, but actually been called 1 times` (today `onMouseDown` both prevents and selects).

- [ ] **Step 3: Write minimal implementation**

Replace lines 25–27 with:

```tsx
<button
  type="button"
  className={styles.clearAll}
  onMouseDown={(e) => e.preventDefault()}
  onClick={onClearAll}
>
  Clear all
</button>
```

Replace lines 32–53 (both buttons inside the `<li>`) with:

```tsx
            <button
              type="button"
              className={styles.termButton}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onSelect(term)}
            >
              <HiOutlineClock className={styles.clockIcon} aria-hidden="true" />
              <span>{term}</span>
            </button>
            <button
              type="button"
              className={styles.removeButton}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onRemove(term)}
              aria-label={`Remove ${term} from recent searches`}
            >
              <HiOutlineX aria-hidden="true" />
            </button>
```

(`onMouseDown` + `preventDefault` keeps the desktop combobox's 200 ms blur behaviour — the input never loses focus on a mouse press, so the dropdown is still mounted when `click` fires.)

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/listings/components/recent-searches src/features/listings/components/search-overlay`
Expected: recent-searches 6 passed; search-overlay's `recent search is clicked` case now passes too.

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/listings/components/recent-searches && pnpm exec stylelint 'src/features/listings/components/recent-searches/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/listings/components/recent-searches
git commit -m "fix(listings): make recent-search buttons keyboard-activatable via onClick"
```

---

### Task 3.3: `SearchQuickCategories` activates on `onClick` with `onMouseDown` prevented

**Files:**

- Modify: `src/features/listings/components/search-quick-categories/index.tsx:20-30`
- Test: `src/features/listings/components/search-quick-categories/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `SearchQuickCategories({ onSelect: (category: ListingCategory) => void })` (existing); `LISTING_CATEGORIES` from `@/features/listings/constants/category` (10 entries, `value`/`label`/`icon`).
- Produces: same component, `onClick`-activated chips with `onMouseDown` prevented.

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/listings/components/search-quick-categories/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import SearchQuickCategories from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SearchQuickCategories', () => {
  it('renders one chip per listing category', () => {
    render(<SearchQuickCategories onSelect={vi.fn()} />);
    const chips = screen.getAllByRole('button');
    expect(chips).toHaveLength(LISTING_CATEGORIES.length);
    expect(chips).toHaveLength(10);
    LISTING_CATEGORIES.forEach((category) => {
      expect(screen.getByRole('button', { name: category.label })).toBeInTheDocument();
    });
  });

  it('selects the category value on click (the path Enter/Space take)', () => {
    const onSelect = vi.fn();
    render(<SearchQuickCategories onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rods' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('rods');
  });

  it('prevents the mousedown default without selecting', () => {
    const onSelect = vi.fn();
    render(<SearchQuickCategories onSelect={onSelect} />);
    const notCancelled = fireEvent.mouseDown(screen.getByRole('button', { name: 'Reels' }));
    expect(notCancelled).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/listings/components/search-quick-categories`
Expected: FAIL — `selects the category value on click`: `expected "spy" to be called 1 times, but got 0 times`; `prevents the mousedown default without selecting`: `expected "spy" to not be called at all, but actually been called 1 times`.

- [ ] **Step 3: Write minimal implementation**

Replace lines 20–30 with:

```tsx
<button
  type="button"
  className={styles.chip}
  onMouseDown={(e) => e.preventDefault()}
  onClick={() => onSelect(entry.value)}
>
  <Icon className={styles.chipIcon} aria-hidden="true" />
  <span>{entry.label}</span>
</button>
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/listings/components/search-quick-categories src/features/listings/components/search-overlay`
Expected: 3 passed; search-overlay now 5 passed.

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/listings/components/search-quick-categories && pnpm exec stylelint 'src/features/listings/components/search-quick-categories/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/listings/components/search-quick-categories
git commit -m "fix(listings): make quick-category chips keyboard-activatable via onClick"
```

---

### Task 3.4: `SearchPill` (shell) — opens the overlay in `flushSync` and focuses its input synchronously

**Files:**

- Create: `src/features/shell/components/search-pill/index.tsx`
- Create: `src/features/shell/components/search-pill/search-pill.module.scss`
- Test: `src/features/shell/components/search-pill/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useShellStore` (default export of `@/features/shell/stores/shell-store`, step 2): `getState().openSearch()`, `getState().searchOverlayOpen`, `getState().reset()`; `SEARCH_OVERLAY_INPUT_ID` (3.1); `flushSync` from `react-dom`; `HiSearch` from `react-icons/hi`.
- Produces: `export default function SearchPill(props: SearchPillProps): JSX.Element` and `export interface SearchPillProps { tone?: 'light' | 'dark'; className?: string }` (default `tone = 'dark'` = parchment page surfaces; `'light'` = the green TopBar in step 7). Renders `<button type="button" aria-label="Search" data-tone={tone}>` with `HiSearch` + the placeholder copy `Search gear, brands, species…`. Consumed by `BrowseLanding` (3.5) and `TopBar` (step 7).

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/shell/components/search-pill/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import useShellStore from '@/features/shell/stores/shell-store';
import { SEARCH_OVERLAY_INPUT_ID } from '@/features/listings/constants/search';
import SearchPill from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  useShellStore.getState().reset();
});

describe('SearchPill', () => {
  it('renders a button named "Search" with the placeholder copy in the dark tone by default', () => {
    render(<SearchPill />);
    const button = screen.getByRole('button', { name: 'Search' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-tone', 'dark');
    expect(button).toHaveTextContent('Search gear, brands, species…');
  });

  it('opens the overlay in the shell store and focuses the overlay input synchronously', () => {
    render(
      <>
        <SearchPill />
        <input id={SEARCH_OVERLAY_INPUT_ID} aria-label="Overlay input" />
      </>,
    );
    expect(useShellStore.getState().searchOverlayOpen).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    expect(useShellStore.getState().searchOverlayOpen).toBe(true);
    expect(document.activeElement).toBe(screen.getByLabelText('Overlay input'));
  });

  it('still opens the overlay when the overlay input is not in the document', () => {
    render(<SearchPill />);
    expect(() => fireEvent.click(screen.getByRole('button', { name: 'Search' }))).not.toThrow();
    expect(useShellStore.getState().searchOverlayOpen).toBe(true);
  });

  it('applies the light tone and an extra className', () => {
    render(<SearchPill tone="light" className="extra" />);
    const button = screen.getByRole('button', { name: 'Search' });
    expect(button).toHaveAttribute('data-tone', 'light');
    expect(button).toHaveClass('extra');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/search-pill`
Expected: FAIL — `Failed to resolve import "../index" from "src/features/shell/components/search-pill/__tests__/index.test.tsx". Does the file exist?`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/components/search-pill/index.tsx`:

```tsx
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

const PLACEHOLDER = 'Search gear, brands, species…';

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
    >
      <HiSearch className={styles.icon} aria-hidden="true" />
      <span className={styles.placeholder} aria-hidden="true">
        {PLACEHOLDER}
      </span>
    </button>
  );
}
```

`src/features/shell/components/search-pill/search-pill.module.scss` (`.icon`/`.placeholder` are declared before `.pill` so the tone override inside `.pill` does not trip stylelint's `no-descending-specificity`):

```scss
@use '@/styles/mixins/breakpoints' as *;

.icon {
  flex-shrink: 0;
  width: var(--spacing-500);
  height: var(--spacing-500);
  color: var(--color-neutral-600);
}

.placeholder {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pill {
  display: flex;
  align-items: center;
  gap: var(--spacing-300);
  width: 100%;
  min-height: var(--min-touch-target);
  padding: 0 var(--spacing-400);
  background: var(--surface-overlay);
  border: 1px solid var(--color-surface-500);
  border-radius: var(--radius-800);
  color: var(--color-neutral-700);
  font-family: inherit;
  font-size: var(--font-size-700);
  line-height: var(--line-height-200);
  text-align: left;
  cursor: pointer;
  transition:
    border-color var(--duration-200) var(--easing-out),
    background-color var(--duration-200) var(--easing-out);

  &:hover {
    border-color: var(--color-primary-400);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
  }

  // On the forest-green TopBar (step 7): the DS site-search field — 13% white surface,
  // 80% white text (5.1:1 measured over primary-500), 60% white glyph (3.64:1, non-text).
  &[data-tone='light'] {
    background: color-mix(in srgb, var(--color-white) 13%, transparent);
    border-color: transparent;
    color: color-mix(in srgb, var(--color-white) 80%, transparent);

    &:hover {
      background: color-mix(in srgb, var(--color-white) 20%, transparent);
    }

    &:focus-visible {
      outline-color: var(--surface-page);
    }

    .icon {
      color: color-mix(in srgb, var(--color-white) 60%, transparent);
    }
  }

  @include breakpoint(md) {
    font-size: var(--font-size-600);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pill {
    transition: none;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/search-pill`
Expected: PASS (4 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/shell/components/search-pill && pnpm exec stylelint 'src/features/shell/components/search-pill/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/search-pill
git commit -m "feat(shell): add SearchPill that opens the overlay and focuses its input in one tap"
```

---

### Task 3.5: `BrowseLanding` — the Browse tab's destination

**Files:**

- Create: `src/features/listings/components/browse-landing/index.tsx`
- Create: `src/features/listings/components/browse-landing/browse-landing.module.scss`
- Test: `src/features/listings/components/browse-landing/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `SearchPill` (3.4); `RecentSearches` (3.2); `useRecentSearches(): { recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches }` from `@/features/listings/hooks/use-recent-searches` (step 1 — `useSyncExternalStore`, server snapshot `[]`, so it is hydration-safe without `useIsMounted`); `LISTING_CATEGORIES` (`{ value, label, icon }[]`) from `@/features/listings/constants/category`; `useRouter` from `next/navigation`; `Link` from `next/link`.
- Produces: `export default function BrowseLanding(): JSX.Element` — `<div className={styles.root}>` root, exactly one `<h1>Browse</h1>`, `SearchPill`, `RecentSearches` (only when there are recents), `<ul aria-label="Categories">` of 10 `<Link href="/category/{value}">` tiles. Never renders `<main>`. Consumed by `/search` (3.6).

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/listings/components/browse-landing/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import useShellStore from '@/features/shell/stores/shell-store';
import BrowseLanding from '../index';

const nav = vi.hoisted(() => ({
  pathname: '/search',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

// RECENT_SEARCHES_STORAGE_KEY — unchanged by the step-1 rewrite of useRecentSearches
const RECENT_KEY = 'nessi-recent-searches';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  useShellStore.getState().reset();
});

describe('BrowseLanding', () => {
  it('renders exactly one h1 and no main landmark', () => {
    const { container } = render(<BrowseLanding />);
    expect(screen.getByRole('heading', { level: 1, name: 'Browse' })).toBeInTheDocument();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.querySelector('main')).toBeNull();
  });

  it('renders a link tile for each of the 10 listing categories', () => {
    render(<BrowseLanding />);
    const list = screen.getByRole('list', { name: 'Categories' });
    expect(within(list).getAllByRole('link')).toHaveLength(10);
    LISTING_CATEGORIES.forEach((category) => {
      expect(within(list).getByRole('link', { name: category.label })).toHaveAttribute(
        'href',
        `/category/${category.value}`,
      );
    });
  });

  it('renders the search pill', () => {
    render(<BrowseLanding />);
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
  });

  it('hides the recent searches section when there are none', () => {
    render(<BrowseLanding />);
    expect(screen.queryByText('Recent searches')).toBeNull();
  });

  it('pushes the results URL and promotes the term when a recent search is clicked', () => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(['shimano', 'trout rod']));
    render(<BrowseLanding />);

    expect(screen.getByText('Recent searches')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'trout rod' }));

    expect(nav.push).toHaveBeenCalledWith('/search?q=trout%20rod');
    expect(JSON.parse(localStorage.getItem(RECENT_KEY)!)).toEqual(['trout rod', 'shimano']);
  });

  it('removes a recent search without navigating', () => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(['shimano', 'trout rod']));
    render(<BrowseLanding />);

    fireEvent.click(screen.getByRole('button', { name: 'Remove shimano from recent searches' }));

    expect(nav.push).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(RECENT_KEY)!)).toEqual(['trout rod']);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/listings/components/browse-landing`
Expected: FAIL — `Failed to resolve import "../index" from "src/features/listings/components/browse-landing/__tests__/index.test.tsx". Does the file exist?`

- [ ] **Step 3: Write minimal implementation**

`src/features/listings/components/browse-landing/index.tsx`:

```tsx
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
```

`src/features/listings/components/browse-landing/browse-landing.module.scss` (gutters per §11.5: 16 → 24 at md → 32 at lg; grid 2-up base, 5-up at md):

```scss
@use '@/styles/mixins/breakpoints' as *;

.root {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-600);
  width: 100%;
  max-width: var(--width-page-max);
  margin: 0 auto;
  padding: var(--spacing-500) var(--spacing-400);

  @include breakpoint(md) {
    gap: var(--spacing-700);
    padding: var(--spacing-700) var(--spacing-600);
  }

  @include breakpoint(lg) {
    padding: var(--spacing-700);
  }
}

.title {
  margin: 0;
  font-size: var(--font-size-1300);
  font-weight: var(--font-weight-700);
  line-height: var(--line-height-100);
  letter-spacing: var(--letter-spacing-100);
  color: var(--color-neutral-900);
}

.search {
  max-width: var(--width-prose);
}

.recents {
  background: var(--surface-raised);
  border-radius: var(--radius-500);
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--spacing-300);
  margin: 0;
  padding: 0;
  list-style: none;

  @include breakpoint(md) {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--spacing-400);
  }
}

.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-200);
  min-height: var(--min-touch-target);
  padding: var(--spacing-500) var(--spacing-300);
  background: var(--surface-raised);
  border: 1px solid var(--color-surface-500);
  border-radius: var(--radius-500);
  color: var(--color-neutral-900);
  text-decoration: none;
  transition:
    border-color var(--duration-200) var(--easing-out),
    background-color var(--duration-200) var(--easing-out);

  &:hover {
    background: var(--surface-overlay);
    border-color: var(--color-primary-400);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
  }
}

.tileIcon {
  width: var(--spacing-700);
  height: var(--spacing-700);
  color: var(--color-primary-500);
}

.tileLabel {
  font-size: var(--font-size-600);
  font-weight: var(--font-weight-500);
  line-height: var(--line-height-200);
  text-align: center;
}

@media (prefers-reduced-motion: reduce) {
  .tile {
    transition: none;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/listings/components/browse-landing`
Expected: PASS (6 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/listings/components/browse-landing && pnpm exec stylelint 'src/features/listings/components/browse-landing/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/listings/components/browse-landing
git commit -m "feat(listings): add BrowseLanding — pill, recent searches and category tiles"
```

---

### Task 3.6: `/search` — relax the redirect and render `BrowseLanding` without `q`/filters

**Files:**

- Modify: `src/app/(frontend)/search/page.tsx:1-46` (whole file)
- Test: `src/app/(frontend)/search/__tests__/page.test.tsx`

**Interfaces:**

- Consumes: `BrowseLanding` (3.5); `SearchResults` (`./search-results`, existing — already handles a missing `q`: title "Search Results", sort `newest`); `redirect` from `next/navigation`.
- Produces: route contract — `q.length === 1` → `redirect('/search')`; no `q` **and** no filter param (`category, condition, price_min, price_max, location_state, free_shipping, species, listing_type`) → `<BrowseLanding />`; otherwise `<Suspense><SearchResults /></Suspense>`. `generateMetadata` titles the landing "Browse Fishing Gear". (Consumed by the Browse tab `/search`, the messages/orders/watchlist empty CTAs and the overlay's `/search?category=`.)

- [ ] **Step 1: Write the failing test**

```tsx
// src/app/(frontend)/search/__tests__/page.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

// Next's redirect() throws and never returns — mirror that so a redirecting render rejects
const redirect = vi.hoisted(() =>
  vi.fn((href: string): never => {
    throw new Error(`NEXT_REDIRECT:${href}`);
  }),
);
vi.mock('next/navigation', () => ({ redirect }));

vi.mock('../search-results', () => ({
  default: () => <div data-testid="search-results" />,
}));

vi.mock('@/features/listings/components/browse-landing', () => ({
  default: () => <div data-testid="browse-landing" />,
}));

import SearchPage from '../page';

type SearchParams = Record<string, string | string[] | undefined>;

function props(params: SearchParams) {
  return { searchParams: Promise.resolve(params) };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SearchPage', () => {
  it('renders the Browse landing without redirecting when there is no q and no filter', async () => {
    render(await SearchPage(props({})));
    expect(screen.getByTestId('browse-landing')).toBeInTheDocument();
    expect(screen.queryByTestId('search-results')).toBeNull();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('treats a whitespace-only q as no query', async () => {
    render(await SearchPage(props({ q: '   ' })));
    expect(screen.getByTestId('browse-landing')).toBeInTheDocument();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('redirects to /search when q is exactly one character', async () => {
    await expect(SearchPage(props({ q: 'a' }))).rejects.toThrow('NEXT_REDIRECT:/search');
    expect(redirect).toHaveBeenCalledWith('/search');
  });

  it('renders results for a category-only URL (no q)', async () => {
    render(await SearchPage(props({ category: 'rods' })));
    expect(screen.getByTestId('search-results')).toBeInTheDocument();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('renders results for a two-character query', async () => {
    render(await SearchPage(props({ q: 'ro' })));
    expect(screen.getByTestId('search-results')).toBeInTheDocument();
    expect(redirect).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run "src/app/(frontend)/search"`
Expected: FAIL — the first two cases reject with `Error: NEXT_REDIRECT:/` (today every missing/short `q` redirects to `/`), `redirects to /search when q is exactly one character` fails with `expected "spy" to be called with arguments: [ '/search' ]` (received `'/'`), and the category-only case rejects with `NEXT_REDIRECT:/`.

- [ ] **Step 3: Write minimal implementation**

Replace the whole of `src/app/(frontend)/search/page.tsx` with:

```tsx
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import BrowseLanding from '@/features/listings/components/browse-landing';
import SearchResults from './search-results';

type SearchParams = Record<string, string | string[] | undefined>;

interface SearchPageProps {
  searchParams: Promise<SearchParams>;
}

/** Filter params that turn the Browse landing into a results page even without `q`. */
const FILTER_KEYS = [
  'category',
  'condition',
  'price_min',
  'price_max',
  'location_state',
  'free_shipping',
  'species',
  'listing_type',
] as const;

function readQuery(params: SearchParams): string {
  return typeof params.q === 'string' ? params.q.trim() : '';
}

function hasFilterParams(params: SearchParams): boolean {
  return FILTER_KEYS.some((key) => params[key] !== undefined);
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const params = await searchParams;
  const q = readQuery(params);
  const hasFilters = hasFilterParams(params);

  const title = q
    ? `Search results for "${q}"`
    : hasFilters
      ? 'Search Fishing Gear'
      : 'Browse Fishing Gear';

  return {
    title,
    description: q ? `Find ${q} fishing gear on Nessi` : 'Search for fishing gear on Nessi',
    ...(hasFilters && { robots: { index: false, follow: true } }),
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const q = readQuery(params);

  // A single character can never match (autocomplete and full-text search need >= 2):
  // drop it and show the landing instead of bouncing to the home page.
  if (q.length === 1) {
    redirect('/search');
  }

  // No query and no filters → the Browse landing (the Browse tab's destination).
  if (!q && !hasFilterParams(params)) {
    return <BrowseLanding />;
  }

  return (
    <Suspense>
      <SearchResults />
    </Suspense>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run "src/app/(frontend)/search"`
Expected: PASS (5 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint "src/app/(frontend)/search" && pnpm typecheck && pnpm build`
Expected: clean; the build lists `/search` as a dynamic (ƒ) route with no errors.

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/search"
git commit -m "feat(search): render the Browse landing at /search and only redirect one-char queries"
```

---

### Task 3.7: Dead `/listings` links → `/search` (orders + watchlist empty states)

**Files:**

- Modify: `src/app/(frontend)/dashboard/orders/orders-page.tsx:60`
- Modify: `src/app/(frontend)/dashboard/watchlist/watchlist-page.tsx:48`
- Test: `src/app/(frontend)/dashboard/watchlist/__tests__/watchlist-page.test.tsx`
- Test: `src/app/(frontend)/dashboard/orders/__tests__/orders-page.test.tsx`

**Interfaces:**

- Consumes: `useWatchlist()` (→ `getWatchedListings` from `@/features/watchlist/services/watchlist`); `useOrders()` (→ `getOrders` from `@/features/orders/services/order`, whose other exports are `getOrder`, `getSellerOrders`, `shipOrder`, `acceptOrder`); `SlidePanel` (reads `window.matchMedia` at render); the `/search` landing (3.6).
- Produces: both empty-state CTAs link to `/search` (there is no `/listings` route — `ls "src/app/(frontend)/listings"` fails today).

- [ ] **Step 1: Write the failing test**

```tsx
// src/app/(frontend)/dashboard/watchlist/__tests__/watchlist-page.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import WatchlistPage from '../watchlist-page';

const getWatchedListings = vi.hoisted(() => vi.fn());
vi.mock('@/features/watchlist/services/watchlist', () => ({
  getWatchedListings,
  getWatchStatus: vi.fn(),
  watchListing: vi.fn(),
  unwatchListing: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/dashboard/watchlist',
  useSearchParams: () => new URLSearchParams(),
}));

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('WatchlistPage — empty state', () => {
  it('links "Browse listings" to the Browse landing at /search', async () => {
    getWatchedListings.mockResolvedValue([]);
    render(<WatchlistPage />, { wrapper: createWrapper() });

    const link = await screen.findByRole('link', { name: 'Browse listings' });
    expect(link).toHaveAttribute('href', '/search');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Your watchlist is empty' }),
    ).toBeInTheDocument();
  });
});
```

```tsx
// src/app/(frontend)/dashboard/orders/__tests__/orders-page.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import OrdersPage from '../orders-page';

const nav = vi.hoisted(() => ({
  pathname: '/dashboard/orders',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

const orderService = vi.hoisted(() => ({
  getOrders: vi.fn(),
  getOrder: vi.fn(),
  getSellerOrders: vi.fn(),
  shipOrder: vi.fn(),
  acceptOrder: vi.fn(),
}));
vi.mock('@/features/orders/services/order', () => orderService);

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  // SlidePanel reads window.matchMedia during render
  vi.stubGlobal(
    'matchMedia',
    vi
      .fn()
      .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
});

describe('OrdersPage — empty state', () => {
  it('links "Browse listings" to the Browse landing at /search', async () => {
    orderService.getOrders.mockResolvedValue([]);
    render(<OrdersPage />, { wrapper: createWrapper() });

    const link = await screen.findByRole('link', { name: 'Browse listings' });
    expect(link).toHaveAttribute('href', '/search');
    expect(screen.getByRole('heading', { level: 2, name: 'No orders yet' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run "src/app/(frontend)/dashboard/watchlist" "src/app/(frontend)/dashboard/orders"`
Expected: FAIL ×2 — `expected <a href="/listings" …> to have attribute "href" with value "/search", but received "/listings"`.

- [ ] **Step 3: Write minimal implementation**

`src/app/(frontend)/dashboard/orders/orders-page.tsx` line 60 — before:

```tsx
            <Link href="/listings" className={styles.browseCta}>
```

after:

```tsx
            <Link href="/search" className={styles.browseCta}>
```

`src/app/(frontend)/dashboard/watchlist/watchlist-page.tsx` line 48 — before:

```tsx
          <Link href="/listings">
```

after:

```tsx
          <Link href="/search">
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run "src/app/(frontend)/dashboard/watchlist" "src/app/(frontend)/dashboard/orders"`
Expected: PASS (2 files, 2 tests). Also: `grep -rn 'href="/listings"' src --include='*.tsx'` prints nothing.

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint "src/app/(frontend)/dashboard/orders" "src/app/(frontend)/dashboard/watchlist" && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/dashboard/orders" "src/app/(frontend)/dashboard/watchlist"
git commit -m "fix(dashboard): point orders and watchlist empty-state CTAs at /search"
```

---

### Task 3.8: `/sell` CTA — interim `/register` → `/?register=true`

**Files:**

- Modify: `src/app/(frontend)/sell/page.tsx:29`

**Interfaces:**

- Consumes: `AuthQueryListener` (step 2) — a guest landing on `/?register=true` gets the register modal and the param stripped; an authenticated user just gets the param stripped.
- Produces: `/sell`'s "Get started" link is never a 404. Step 4 replaces this `<Link>` with `<SellCta />` (do not add a test that step 4 would have to delete — verification is a grep).

- [ ] **Step 1: Verify the dead link exists today**

Run: `grep -n 'href="/register"' "src/app/(frontend)/sell/page.tsx" && ls "src/app/(frontend)/register" 2>&1 | head -1`
Expected: `29:        <Link href="/register" className={styles.ctaButton}>` followed by `ls: src/app/(frontend)/register: No such file or directory`.

- [ ] **Step 2: Write minimal implementation**

Line 29 — before:

```tsx
        <Link href="/register" className={styles.ctaButton}>
```

after:

```tsx
        <Link href="/?register=true" className={styles.ctaButton}>
```

- [ ] **Step 3: Verify**

Run: `grep -rn 'href="/register"' src --include='*.tsx'; grep -n 'href="/?register=true"' "src/app/(frontend)/sell/page.tsx"`
Expected: the first grep prints nothing; the second prints line 29 with the new href.

- [ ] **Step 4: Lint + typecheck the touched files**

Run: `pnpm exec eslint "src/app/(frontend)/sell/page.tsx" && pnpm typecheck`
Expected: clean

- [ ] **Step 5: Commit**

```bash
git add "src/app/(frontend)/sell/page.tsx"
git commit -m "fix(sell): route the Get started CTA to /?register=true until SellCta lands"
```

---

### Task 3.9: Cart guest "Sign In to Checkout" opens the login modal

**Files:**

- Modify: `src/app/(frontend)/cart/cart-page.tsx:17` (add import after `useContextStore`) and `:180-185` (guest notice)
- Test: `src/app/(frontend)/cart/__tests__/cart-page.test.tsx`

**Interfaces:**

- Consumes: `useAuthModalStore` (default export of `@/features/shell/stores/auth-modal-store`, step 2): `getState().openLogin()`, `getState().modal`, `getState().reset()`; `Button({ style, onClick })` from `@/components/controls/button` (`onClick?: () => void`); `useGuestCart()` (reads `localStorage['nessi_cart']`, items `{ listingId, priceAtAdd, addedAt }`); `useContextStore` (real, persisted under `nessi-context`); the cart hooks' services in `@/features/cart/services/cart` (`getCart, getCartCount, addToCart, removeFromCart, clearCart, validateCart, mergeGuestCart, refreshExpiry`).
- Produces: the guest notice renders `<Button style="primary" onClick={() => useAuthModalStore.getState().openLogin()}>Sign In to Checkout</Button>` — no `/auth/login` link anywhere (`src/app/(frontend)/auth/` contains only `reset-password`). No continuation is passed: the user is already on `/cart`, which re-renders as the authenticated cart after `AuthModals` closes and `SessionEffects` merges the guest cart.

- [ ] **Step 1: Write the failing test**

```tsx
// src/app/(frontend)/cart/__tests__/cart-page.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import CartPage from '../cart-page';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
}));

// Mock the cart services (not the hooks) — a guest must never call any of them
const cartService = vi.hoisted(() => ({
  getCart: vi.fn(),
  getCartCount: vi.fn(),
  addToCart: vi.fn(),
  removeFromCart: vi.fn(),
  clearCart: vi.fn(),
  validateCart: vi.fn(),
  mergeGuestCart: vi.fn(),
  refreshExpiry: vi.fn(),
}));
vi.mock('@/features/cart/services/cart', () => cartService);

vi.mock('@/features/listings/components/also-liked-strip', () => ({
  default: () => null,
}));

// STORAGE_KEY in @/features/cart/utils/guest-cart
const GUEST_CART_KEY = 'nessi_cart';

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  useAuthModalStore.getState().reset();
});

describe('CartPage — guest', () => {
  it('opens the login modal from "Sign In to Checkout" instead of linking to /auth/login', () => {
    localStorage.setItem(
      GUEST_CART_KEY,
      JSON.stringify([
        { listingId: 'listing-1', priceAtAdd: 4500, addedAt: new Date().toISOString() },
      ]),
    );
    render(<CartPage />, { wrapper: createWrapper() });

    expect(screen.queryByRole('link', { name: 'Sign In to Checkout' })).toBeNull();
    expect(document.querySelector('a[href="/auth/login"]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Sign In to Checkout' }));

    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(cartService.getCart).not.toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('keeps the empty-state "Start Shopping" link for a guest with no items', () => {
    render(<CartPage />, { wrapper: createWrapper() });
    expect(screen.getByRole('link', { name: 'Start Shopping' })).toHaveAttribute('href', '/');
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run "src/app/(frontend)/cart"`
Expected: FAIL — first case: `expected null not to be null` is not it; the actual failure is `expected <a href="/auth/login">…</a> to be null` at the `queryByRole('link', { name: 'Sign In to Checkout' })` assertion (today the button sits inside a `<Link href="/auth/login">`).

- [ ] **Step 3: Write minimal implementation**

`src/app/(frontend)/cart/cart-page.tsx` — add after line 17 (`import useContextStore from '@/features/context/stores/context-store';`):

```tsx
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
```

Replace lines 180–185 — before:

```tsx
<div className={styles.guestNotice} role="status">
  <p>Sign in to complete your purchase and save your cart.</p>
  <Link href="/auth/login">
    <Button style="primary">Sign In to Checkout</Button>
  </Link>
</div>
```

after:

```tsx
<div className={styles.guestNotice} role="status">
  <p>Sign in to complete your purchase and save your cart.</p>
  <Button style="primary" onClick={() => useAuthModalStore.getState().openLogin()}>
    Sign In to Checkout
  </Button>
</div>
```

(`Link` stays imported — it is still used for the seller header, `/` and `/listing/[id]` links. `Modal` captures `document.activeElement` on open, so focus returns to this button when the dialog closes.)

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run "src/app/(frontend)/cart"`
Expected: PASS (2 tests). Also: `grep -rn 'href="/auth/login"' src --include='*.tsx'` prints nothing.

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint "src/app/(frontend)/cart" && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/cart"
git commit -m "fix(cart): open the login modal from the guest checkout notice instead of /auth/login"
```

---

### Task 3.10: `MessageButton` guest branch → `openLogin()` (no toast)

**Files:**

- Modify: `src/features/messaging/components/message-button/index.tsx:3-8` (imports) and `:38-53` (`handleClick`)
- Test: `src/features/messaging/components/message-button/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useAuthModalStore.getState().openLogin()` (step 2); `useCreateThread({ onSuccess, onError })` → `createThread` from `@/features/messaging/services/messaging`; `useAuth()`; `useToast()` (kept for the error toast).
- Produces: `MessageButton({ participantId, participantName, className? })` — unchanged props; guests get the login modal, never a toast (convention §11.7).

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/messaging/components/message-button/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import MessageButton from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast }),
}));

const createThread = vi.hoisted(() => vi.fn());
vi.mock('@/features/messaging/services/messaging', () => ({ createThread }));

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  useAuthModalStore.getState().reset();
});

describe('MessageButton', () => {
  it('opens the login modal for a guest and shows no toast', () => {
    render(<MessageButton participantId="member-2" participantName="Alex" />, {
      wrapper: createWrapper(),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Message Alex' }));

    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(showToast).not.toHaveBeenCalled();
    expect(createThread).not.toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('creates a direct thread and navigates to it for a member', async () => {
    authState.user = { id: 'member-1' };
    createThread.mockResolvedValue({ id: 'thread-9' });
    render(<MessageButton participantId="member-2" participantName="Alex" />, {
      wrapper: createWrapper(),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Message Alex' }));

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/dashboard/messages/thread-9'));
    expect(createThread).toHaveBeenCalledWith({
      type: 'direct',
      participantIds: ['member-1', 'member-2'],
      roles: ['initiator', 'recipient'],
    });
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/messaging/components/message-button`
Expected: FAIL — `opens the login modal for a guest`: `expected null to be 'login'` (and `showToast` was called with `Sign in to message`).

- [ ] **Step 3: Write minimal implementation**

Imports (lines 3–8) — add after line 7 (`import { useCreateThread } …`):

```tsx
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
```

Replace lines 38–53 (`handleClick`) with:

```tsx
const handleClick = useCallback(() => {
  if (!isAuthenticated || !user) {
    // The login modal is the gate (never a toast). The user stays on this page and can tap
    // Message again once signed in, so no continuation is recorded.
    useAuthModalStore.getState().openLogin();
    return;
  }

  mutate({
    type: 'direct',
    participantIds: [user.id, participantId],
    roles: ['initiator', 'recipient'],
  });
}, [isAuthenticated, user, participantId, mutate]);
```

(`showToast` is still used by `useCreateThread`'s `onError`; `participantName` is still used by the `aria-label`.)

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/messaging/components/message-button`
Expected: PASS (2 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/messaging/components/message-button && pnpm exec stylelint 'src/features/messaging/components/message-button/*.scss' && pnpm typecheck`
Expected: clean (no `react-hooks/exhaustive-deps` warning — the dependency list matches the new body)

- [ ] **Step 6: Commit**

```bash
git add src/features/messaging/components/message-button
git commit -m "fix(messaging): gate MessageButton guests with the login modal instead of a toast"
```

---

### Task 3.11: `FollowButton` guest branch → `openLogin()` (no toast)

**Files:**

- Modify: `src/features/follows/components/follow-button/index.tsx:3-11` (imports) and `:43-51` (guest branch of `handleClick`)
- Test: `src/features/follows/components/follow-button/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useAuthModalStore.getState().openLogin()` (step 2); `useFollowStatus`/`useFollowerCount`/`useFollowToggle` → `getFollowStatus`, `getFollowerCount`, `followTarget(targetType, targetId)`, `unfollowTarget`, `getFollowing` from `@/features/follows/services/follow`; `FollowButtonProps` from `@/features/follows/types/follow-button`.
- Produces: `FollowButton` — unchanged props; guests get the login modal, never a toast. (The button is `disabled` while `useFollowStatus` is loading — tests wait for it to enable.)

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/follows/components/follow-button/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import FollowButton from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast }),
}));

const followService = vi.hoisted(() => ({
  getFollowStatus: vi.fn(),
  getFollowerCount: vi.fn(),
  followTarget: vi.fn(),
  unfollowTarget: vi.fn(),
  getFollowing: vi.fn(),
}));
vi.mock('@/features/follows/services/follow', () => followService);

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  useAuthModalStore.getState().reset();
  followService.getFollowStatus.mockResolvedValue({ is_following: false });
  followService.getFollowerCount.mockResolvedValue({ count: 12 });
});

describe('FollowButton', () => {
  it('opens the login modal for a guest and shows no toast', async () => {
    render(<FollowButton targetType="shop" targetId="shop-1" targetName="Reel Deals" />, {
      wrapper: createWrapper(),
    });
    const button = screen.getByRole('button', { name: 'Follow Reel Deals' });
    await waitFor(() => expect(button).not.toBeDisabled());

    fireEvent.click(button);

    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(showToast).not.toHaveBeenCalled();
    expect(followService.followTarget).not.toHaveBeenCalled();
  });

  it('follows and toasts "Following" for a member', async () => {
    authState.user = { id: 'member-1' };
    followService.followTarget.mockResolvedValue({ success: true });
    render(<FollowButton targetType="shop" targetId="shop-1" targetName="Reel Deals" />, {
      wrapper: createWrapper(),
    });
    const button = screen.getByRole('button', { name: 'Follow Reel Deals' });
    await waitFor(() => expect(button).not.toBeDisabled());

    fireEvent.click(button);

    await waitFor(() => expect(followService.followTarget).toHaveBeenCalledWith('shop', 'shop-1'));
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Following', type: 'success' }),
    );
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/follows/components/follow-button`
Expected: FAIL — `opens the login modal for a guest`: `expected null to be 'login'` (and `showToast` was called with `Sign in to follow`).

- [ ] **Step 3: Write minimal implementation**

Imports (lines 3–11) — add after line 8 (`import { useFollowToggle } …`):

```tsx
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
```

Replace lines 43–51 (the start of `handleClick` through the guest `return;` and its closing `}`) — before:

```tsx
  const handleClick = useCallback(() => {
    if (!isAuthenticated) {
      showToast({
        message: 'Sign in to follow',
        description: `Create an account or sign in to follow ${targetName}.`,
        type: 'error',
      });
      return;
    }
```

after:

```tsx
  const handleClick = useCallback(() => {
    if (!isAuthenticated) {
      // The login modal is the gate (never a toast); the user stays on this page.
      useAuthModalStore.getState().openLogin();
      return;
    }
```

(The rest of `handleClick` and its dependency list `[isAuthenticated, isFollowing, mutate, showToast, targetName]` stay as they are — `showToast`/`targetName` are still used by the success toasts.)

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/follows/components/follow-button`
Expected: PASS (2 tests). Also: `grep -rn "Sign in to message\|Sign in to follow" src --include='*.tsx'` prints nothing.

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/follows/components/follow-button && pnpm exec stylelint 'src/features/follows/components/follow-button/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/follows/components/follow-button
git commit -m "fix(follows): gate FollowButton guests with the login modal instead of a toast"
```

---

### Task 3.12: Docs — listings / follows / messaging CLAUDE.md reflect the new behaviour

**Files:**

- Modify: `src/features/listings/CLAUDE.md:14` (after this line), `:37`, after `:227` (component table), after `:260` (pages table)
- Modify: `src/features/follows/CLAUDE.md:173`, `:179`, `:209`
- Modify: `src/features/messaging/CLAUDE.md:202`

**Interfaces:**

- Consumes: the names shipped above (`SEARCH_OVERLAY_INPUT_ID`, `SearchPill`, `BrowseLanding`, `useAuthModalStore.getState().openLogin()`).
- Produces: Prettier-clean docs (CI `format:check` covers every CLAUDE.md). Step 8 owns the shell/nav docs; this task only fixes the three feature docs whose statements step 3 made false.

- [ ] **Step 1: Confirm the stale statements exist**

Run: `grep -n "toast for unauthenticated" src/features/messaging/CLAUDE.md; grep -n "sign-in toast\|Auth gate: \"Sign in to follow" src/features/follows/CLAUDE.md; grep -c "BrowseLanding\|constants/search.ts" src/features/listings/CLAUDE.md`
Expected: `202:…toast for unauthenticated…`, `173:…sign-in toast…` + `179:- Auth gate: "Sign in to follow…`, and `0`.

- [ ] **Step 2: Write the doc changes**

`src/features/listings/CLAUDE.md` — insert after line 14:

```md
- **constants/search.ts** — `SEARCH_OVERLAY_INPUT_ID` (`'search-overlay-input'`): DOM id of the overlay input. `SearchPill` (`src/features/shell/components/search-pill/`) opens the overlay inside `flushSync` and focuses this element synchronously so iOS shows the keyboard on the first tap
```

Replace line 37 with:

```md
- **components/search-overlay/** — Full-screen mobile search overlay with focus trap, scroll lock, portal to `#modal-root`. Opened via `useShellStore.getState().openSearch()`. The input is a labelled `role="combobox"` (`id={SEARCH_OVERLAY_INPUT_ID}`, `aria-expanded`), the form is a `role="search"` landmark, the clear button is 44×44. `RecentSearches` / `SearchQuickCategories` children activate on `onClick` (keyboard-safe) and call `preventDefault()` on `onMouseDown` so the desktop combobox keeps focus
```

Insert after line 227 (the `FollowedSellersStrip` row) in the components table:

```md
| `BrowseLanding` | `components/browse-landing/` | Browse tab destination rendered by `/search` when there is no `q` and no filter param: `<h1>Browse</h1>`, `SearchPill`, `RecentSearches` (shared list via `useRecentSearches`) and a 2-up (5-up at md) grid of the 10 `LISTING_CATEGORIES` as links to `/category/{value}`. `<div>` root — never renders `<main>`. |
```

Insert after line 260 (the `/category/[slug]` row) in the pages table:

```md
| `/search` | Server page: `BrowseLanding` when there is no `q` and no filter param; `SearchResults` otherwise (`?category=rods` works without `q`); a one-character `q` redirects to `/search` |
```

`src/features/follows/CLAUDE.md` — replace line 173 with:

```md
**Auth gate:** Unauthenticated users get the shared login modal (`useAuthModalStore.getState().openLogin()` from `@/features/shell/stores/auth-modal-store`) instead of triggering the follow mutation. No redirect and no toast — the user stays on the current page and can follow after signing in.
```

Delete line 179 (`- Auth gate: "Sign in to follow — Create an account or sign in to follow {targetName}."`).

Replace line 209 with:

```md
- **Auth gate pattern** — `FollowButton` checks `useAuth().isAuthenticated` before calling the follow mutation. Unauthenticated users get the shared login modal (`useAuthModalStore.getState().openLogin()`) — never a toast as the gate, never a link to `/auth/login` — and stay on the current page. Reuse this for any social action that requires auth.
```

`src/features/messaging/CLAUDE.md` — replace line 202 with:

```md
Reusable `'use client'` button for initiating direct message threads from server-rendered pages (member profile, shop profile). Props: `{ participantId: string; participantName: string; className?: string }`. Encapsulates the auth gate (guests get the shared login modal via `useAuthModalStore.getState().openLogin()`, never a toast), the `useCreateThread` call with `type: 'direct'`, and navigation to `/dashboard/messages/{thread.id}`. Shows `aria-busy` during the pending state.
```

- [ ] **Step 3: Format and verify**

Run: `pnpm exec prettier --write src/features/listings/CLAUDE.md src/features/follows/CLAUDE.md src/features/messaging/CLAUDE.md && pnpm exec prettier --check src/features/listings/CLAUDE.md src/features/follows/CLAUDE.md src/features/messaging/CLAUDE.md && grep -rn "toast for unauthenticated\|sign-in toast\|Sign in to follow —" src/features/messaging/CLAUDE.md src/features/follows/CLAUDE.md`
Expected: `All matched files use Prettier code style!` (Prettier re-aligns the two markdown tables) and the final grep prints nothing.

- [ ] **Step 4: Commit**

```bash
git add src/features/listings/CLAUDE.md src/features/follows/CLAUDE.md src/features/messaging/CLAUDE.md
git commit -m "docs(features): document BrowseLanding, the labelled search overlay and the modal auth gates"
```

---

## Step 3 verification (run before opening the PR)

# ---- CI gates (all six must pass on the step-3 PR) ----

pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build

# ---- Dead links and toast gates are gone (each grep prints nothing) ----

grep -rn 'href="/listings"' src --include='_.tsx'
grep -rn 'href="/register"' src --include='_.tsx'
grep -rn 'href="/auth/login"' src --include='_.tsx'
grep -rn "Sign in to message\|Sign in to follow" src --include='_.tsx'

# and the interim sell link is in place

grep -n 'href="/?register=true"' "src/app/(frontend)/sell/page.tsx"

# ---- Step-3 test files (expected: 11 files, all passing) ----

pnpm vitest run src/features/listings/components/search-overlay src/features/listings/components/recent-searches src/features/listings/components/search-quick-categories src/features/shell/components/search-pill src/features/listings/components/browse-landing "src/app/(frontend)/search" "src/app/(frontend)/dashboard/watchlist" "src/app/(frontend)/dashboard/orders" "src/app/(frontend)/cart" src/features/messaging/components/message-button src/features/follows/components/follow-button

# ---- Playwright smoke (/ui-test against `pnpm dev` on :3000) ----

# 375×812, guest:

# - goto /search → status 200, page.url() ends with '/search' (no redirect); exactly one h1 with text 'Browse';

# locator('a[href^="/category/"]').count() === 10; button[aria-label="Search"] visible;

# document.querySelector('h1').closest('main') === null

# - goto /search?q=a → page.url() ends with '/search' (one redirect, not '/')

# - goto /search?category=rods → h1 'Search Results' (no redirect); goto /search?q=ro → results page

# - /search: click the pill → dialog[aria-label="Search"] visible; document.activeElement.id === 'search-overlay-input';

# input has role=combobox + aria-expanded="false"; form[role="search"][aria-label="Site search"] exists;

# type 'r' → button[aria-label="Clear search"] getBoundingClientRect() width ≥ 44 and height ≥ 44

# - overlay keyboard: localStorage.setItem('nessi-recent-searches','["trout rod"]'), reload, open the overlay,

# Tab to the button 'trout rod', press Enter → page.url() ends with '/search?q=trout%20rod'

# - /sell → click 'Get started' → URL becomes /?register=true → the register dialog (#register-title) opens and the param is stripped (step 2 AuthQueryListener)

# - /cart with localStorage nessi_cart=[{"listingId":"<uuid>","priceAtAdd":4500,"addedAt":"<iso>"}] →

# 'Sign In to Checkout' is a <button> (no a[href="/auth/login"]); click → login dialog (#login-title) visible; no toast

# - /member/[slug] (a real member) → click 'Message …' → login dialog, no toast; click 'Follow …' → login dialog, no toast

# 375×812, signed in (member with no orders / empty watchlist / no threads):

# - /dashboard/orders and /dashboard/watchlist: a:has-text('Browse listings') href === '/search' and clicking lands on the Browse landing

# - /dashboard/messages empty state 'Browse listings' → /search landing (no redirect to '/')

# 1280×800:

# - desktop combobox #site-search: focus it, click the recent search 'trout rod' in the dropdown → URL /search?q=trout%20rod

# (click now runs onClick; the 200 ms blur timer is preserved by design — keyboard Enter is asserted in the overlay above)

# - click the quick-category chip 'Rods' in the dropdown → /search?category=rods results

# 320×568:

# - /search landing: document.documentElement.scrollWidth <= 320 (no horizontal scroll); pill and every category tile ≥ 44px tall

# ---- a11y (/a11y-audit) ----

# /search landing, and again with the overlay open: no violations for aria-allowed-role, label, button-name,

# link-name, landmark-unique (one search landmark per surface) — the h3 inside the shared RecentSearches is pre-existing.
