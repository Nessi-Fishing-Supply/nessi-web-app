# UI Overhaul SP1 — Navigation Shell + Account Hub — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Nessi's 567-line navbar with the design-system two-bar shell (forest-green TopBar, floating parchment BottomTabBar with the Sell FAB) and rebuild `/dashboard` as an account hub, in eight steps that each leave the app fully working.

**Architecture:** A client `AppShell` mounted from the server root layout owns the TopBar (brand / detail / minimal variants), the BottomTabBar, the single `main#main-content` landmark, the skip link, session-wide effects, the auth modals, the gate/context sheets and the search overlay. A pure route registry (`getShellConfig(pathname)`) decides the chrome per path; Zustand stores hold shell UI state and post-login continuations; the hub composes existing Tanstack hooks behind an explicit `enabled` matrix with zero new endpoints. Steps 1–3 are foundations and extractions with no visible layout change; step 4 adds the bottom bar under the old navbar; steps 5–6 rebuild the dashboard shell and hub; step 7 swaps the TopBar in and deletes the navbar; step 8 updates docs and the showcase.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript (strict), SCSS modules with the DS token files in `src/styles/variables/`, Tanstack Query v5, Zustand + `createSelectors`, Supabase (`@supabase/ssr`), react-icons (`react-icons/hi`), Vitest + Testing Library, Playwright via `/ui-test`, pnpm.

**Spec:** `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md` — every task below argues from it; executors read both. The interface contract that fixes every shared name lives in Appendix A of this plan.

## Status

Live progress record. `git log` is the final word on what actually shipped. Update the table when a
step finishes.

Per-task rulings, review outcomes and verifications were worked in an SDD ledger under `.superpowers/`,
which is **gitignored** (`.gitignore:36`) — a tracked file cannot cite it as evidence, so this one no
longer does. Everything durable from that ledger has been published where a reader can actually open it:

- `docs/archive/2026-09-03-sp1-navigation-shell-ledger.md` — the SP1 decision ledger.
- `docs/design/v1/components/exceptions.md` — the settled component rulings and DS departures.
- `docs/design/v1/components/live-ds-structural-diff-2026-09-04.md` — the verbatim live-DS structural
  diff (rescued 2026-09-05).
- `scripts/shell-smoke.mjs` — the shell regression check (rescued 2026-09-05).

The raw per-task working files were deliberately not published: the code and `git log` supersede them.

| Step                     | State                                                      | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------ | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 — Foundations          | **Complete** on `feature/ui-overhaul-sp1-navigation-shell` | 14/14 tasks. Not merged to `main`; not pushed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2 — Extract session/auth | **Complete** on `feature/ui-overhaul-sp1-navigation-shell` | 12/12 tasks (2.1–2.12). Task 2.3 shipped a hardened `sanitizeReturnTo` — see Deviations below.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 3 — Browse landing       | **Complete** on `feature/ui-overhaul-sp1-navigation-shell` | 12/12 tasks. First user-visible change: `/search` renders BrowseLanding.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 4 — Bottom bar           | **Complete** on `feature/ui-overhaul-sp1-navigation-shell` | 13/13 tasks. BottomTabBar + Sell FAB + AppShell live; the shell now owns the single `main` landmark.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 5 — Dashboard shell      | **Complete** on `feature/ui-overhaul-sp1-navigation-shell` | 8/8 tasks. `/dashboard/notifications` is a real route; SideNav is a labelled landmark. 5.4 needed no change — the registry rows already existed.                                                                                                                                                                                                                                                                                                                                                                                                          |
| 6 — Account hub          | **Complete** on `feature/ui-overhaul-sp1-navigation-shell` | 13/13 tasks. `/dashboard` is the Account Hub; global context switcher live. First page _body_ redesigned.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 7 — TopBar swap          | **Complete** on `feature/ui-overhaul-sp1-navigation-shell` | 11/11 tasks. Navbar, NotificationBar, NotificationBell, NotificationPanel and Dropdown deleted (`f357e119`); TopBar renders from the route registry (`431adcf6`). Nine follow-ups under `src/components/navigation`/`src/features/shell` landed after the delete; two changed the contract: `fe79a7df` replaced the SearchPill/SiteSearch split with a single icon-toggle `SiteSearch`, and `c8d5c2db` made the TopBar Sell pill lg-only.                                                                                                                 |
| 8 — Docs + showcase      | Not started                                                | What is measurably outstanding today: the showcase still renders the static SVG nav mock (`src/app/(frontend)/dev/components/page.tsx:712-713` says so in its own comment), and the step's doc gate — `grep -rn -i 'navbar' --include=CLAUDE.md .` → no output — is red at 18 hits across 8 files (root `CLAUDE.md:141`, plus `context`, `auth`, `shell`, `shops`, `cart`, `recently-viewed` and `notifications` under `src/features/`). Must reflect the hardened `sanitizeReturnTo` (commit `d044ef8`), not the version this plan originally specified. |

**Deviations from the plan as written**, recorded so no executor re-derives the superseded version:

- **Rollout:** the branch, not `main` (see Execution rules).
- **Steps 5-8 plan text was corrected on 2026-09-02** (commit `d36487d`) after a pre-flight audit found
  stale line anchors and two gates that could never go green. Trust the content locators, not any line
  number a task cites.
- **`switchToLogin` preserves `inviteToken`** (commit `c7ab6ef`, Ruling N) — contract §3.11 originally
  specified clearing it, which silently dropped invites on a register -> login -> register round trip.
- **`sanitizeReturnTo` (Task 2.3):** shipped with an ASCII control-character rejection the plan's original
  code block lacked. Without it, `?returnTo=/%09/evil.com` is an open redirect during login. Task 2.3, the
  contract (§3.10) and step 8 have all been corrected to the shipped version; the dead scheme-prefix check
  was dropped as unreachable.

---

## Global Constraints

**Mobile-first**

- Root `CLAUDE.md`: "**Mobile-first is mandatory.** Nessi is a consumer marketplace — the majority of users browse, buy, and list gear on their phones. All styles must be written for the smallest screen first, then progressively enhanced with `@include breakpoint()` for larger viewports. Never write `max-width` media queries or desktop-first styles that get overridden downward."
- `src/styles/CLAUDE.md`: "**Base styles = mobile styles.** The un-media-queried CSS is what phones see. No exceptions." / "**Never use `max-width` media queries.**" / "**Never use `@media (max-width: ...)` directly.** Always use `@include breakpoint()`"
- Spec §11.5: "Breakpoints are xs 320 / sm 375 / md 768 / lg 1024 / xl 1280 via `@include breakpoint()` only; `lg` is "desktop" for chrome decisions." (Actual mixin values in `src/styles/mixins/breakpoints.scss`: `xs: 320px, sm: 375px, md: 768px, lg: 1024px, xl: 1280px`. `src/styles/CLAUDE.md` currently lists wrong values (sm 480 / xl 1200) and `--space-*` tokens that do not exist — step 1 corrects it.)
- Spec §8: reduced motion blocks are "wrapped in `@media (prefers-reduced-motion: reduce)` blocks (precedent: `create-wizard.module.scss`) — the one permitted raw media query."

**Naming / component shape**

- Root `CLAUDE.md`: "All file and folder names use **kebab-case**, enforced by `eslint-plugin-check-file`" … "**Exports:** React components use PascalCase (`export default function LoginForm`), hooks use camelCase with `use` prefix (`export function useAllProducts`)"
- Spec §3: "Every component is a folder with `index.tsx` + `{name}.module.scss` + `__tests__/index.test.tsx`, kebab-case, tokens only, `@use '@/styles/mixins/breakpoints' as *;`, mobile-first. Mounted checks use the `useSyncExternalStore` idiom (react-hooks v7 forbids `setState` in effects). Icons from `react-icons/hi`; chrome text is DM Sans (serif only for the wordmark asset). Vendor prefixes are never written by hand"

**Tokens only**

- `src/styles/CLAUDE.md`: "**Do not hardcode colors, spacing, font sizes, or shadows.** Always use the corresponding token. If a new value is needed, add it to the appropriate variables file first."
- Real token families (`src/styles/variables/*.scss`): `--spacing-50…1200`, `--font-size-100…1500`, `--font-weight-300…700`, `--line-height-100…500`, `--letter-spacing-100…500`, `--radius-100…800` + `--radius-circle`, `--shadow-100…500` + `--shadow-sell` + `--shadow-focus-*`, `--duration-100…500`, `--easing-out|in|spring|linear`, `--z-100…1200`, `--height-nav-top` (56px), `--height-nav-bottom` (60px), `--height-purchase-bar` (80px), `--min-touch-target` (44px), `--surface-page|raised|overlay|sunken|nav`.
- Spec §11.4: "Page `--surface-page`; cards, tiles, lists, sheets `--surface-raised`; modals, menus, dropdowns, inputs, slide panels `--surface-overlay`; inset wells `--surface-sunken`; green bar `--surface-nav`; glass pill `--surface-nav-pill`. `--color-white` only for the toggle knob."
- Spec §11.3: "Never hardcode 56/60/64px — use `--height-nav-top`, `--height-nav-bottom`, `--height-purchase-bar`."
- Spec §11.12: "No hand-written vendor prefixes (stylelint `property-no-vendor-prefix`; autoprefixer handles them); SVG colours via CSS properties (`style={{ stroke }}` or a class), never `var()` in presentation attributes."

**Accessibility (WCAG 2.1 AA)**

- Root `CLAUDE.md`: "**All form inputs** must have: `aria-required` on required fields, `aria-describedby` linking to error messages, `aria-invalid` on error state, correct `autocomplete` attribute" / "**All buttons** must have: `aria-busy` when in loading state, `aria-label` when icon-only" / "**All modals** must have: `aria-labelledby` or `aria-label`, focus trap (Tab cycles within modal), focus restoration on close" / "**All notifications** must have: `role="status"` or `role="alert"` with `aria-live`, decorative icons use `aria-hidden="true"`" / "**All interactive elements** must have: visible focus indicator (`:focus-visible`), minimum 44x44px tap target on mobile" / "**Screen reader text** — use the `.sr-only` global class"
- Spec §11.11: "Icon-only controls have `aria-label`; active nav items `aria-current="page"`; gated actions are `<button aria-haspopup="dialog">`, not links that `preventDefault`; 44px targets; `:focus-visible` never removed; modal dialogs trap Tab, non-modal popovers close on focusout instead; every dialog closes on Escape and restores focus; closed sheets are `inert`; motion wrapped in `prefers-reduced-motion: reduce`; text contrast ≥ 4.5:1 and indicator contrast ≥ 3:1 **measured on the actual surface**"
- Spec §8 landmarks: "exactly one `banner`, one `main` (shell-owned, `#main-content`, `tabIndex={-1}`), one exposed `Primary` navigation per viewport, `Dashboard` navigation at lg, `search` on both search forms, `dialog`s."

**No `<main>` in pages / no `router.back()`**

- Spec §11.2: "The shell owns `banner`, the single `main#main-content`, both `navigation`s, dialogs and the skip target. Pages render a `<div>` root and exactly one `<h1>`; **never render `<main>`** (axe `landmark-no-duplicate-main` runs in the smoke). Never add `'use client'` to a `layout.tsx`. Detail chrome comes from the registry, not from ad-hoc headers"
- Spec §6: "Back targets are explicit registry routes, never `router.back()` (wizards and server-redirected pages may have no history)"; §11.1: "the page must then offer its own explicit exit route (never `router.back()`)". (`edit-wizard/index.tsx:131` is the only `router.back()` in `src` — removed in step 5.)

**Tanstack / Zustand / data**

- Root `CLAUDE.md`: "**Server state (data fetching):** Tanstack Query … All data fetching should use `useQuery`/`useMutation` hooks, not `useEffect` + `useState`. Query hooks live in `features/{domain}/hooks/`." / "**Client state (UI/app state):** Zustand for cross-component client state … Stores live in `features/{domain}/stores/`. Use the `createSelectors` utility from `src/libs/create-selectors.ts` for auto-generated typed selectors (`useStore.use.propertyName()`)."
- Spec §7: "all services go through `@/libs/fetch` (context header + 403 revocation); no `refetchInterval`; `staleTime` 60s default; hydration-sensitive markup behind `useIsMounted()` (extracted to `src/features/shared/hooks/use-is-mounted.ts`); badges render `—` while loading so tests can distinguish states; any new context-dependent hook must include `contextKey` in its key."
- Spec §11.9: "Tanstack hooks with `enabled: !!user?.id`; … every hook that can 403 in shop context takes an `enabled` derived from `useShopPermissions().isPending` + `hasAccess` — write the expression down next to the call. When you change a query key, grep for every `setQueryData`/`getQueryData` that targets it and move them with it (prefix `setQueriesData` when several entries share a shape)."
- Spec §5: "Rule for implementers: every hook call in `useHubSummary` appears in this table with its `enabled` expression; a hook not in the table is not called from the hub."
- Spec §11.10: "Anything reading auth, the context store or storage renders behind `useIsMounted()` with a fixed-size placeholder; choose breakpoint markup with CSS, never with `window.innerWidth` in render; `useMediaQuery` is for event handlers only."

**Auth gating**

- Spec §11.7: "In-app entries call `useAuthModalStore.getState().openLogin({ continueWith })` / `openRegister(undefined, { continueWith })` or `useShellStore.getState().openGate(reason, opener, continueWith)` — **always pass where the user was going** (`{kind:'href', href}` or `{kind:'sell'}`) … never push guests to `/dashboard/*`, never show a toast as the gate, never link to `/auth/login` or `/register`. … any new post-redirect param must be handled (toast + strip) in `AuthQueryListener`, never left in the URL."

**Insets (spec §2 + §11.3)**

```scss
:root {
  --shell-bottom-inset: 0px;
  --shell-bottom-safe: env(safe-area-inset-bottom, 0px);
}
body.hasBottomBar {
  --shell-bottom-inset: calc(
    var(--height-nav-bottom) + var(--spacing-400) + var(--spacing-300) +
      env(safe-area-inset-bottom, 0px)
  );
  --shell-bottom-safe: 0px;
  @include breakpoint(lg) {
    --shell-bottom-inset: 0px;
    --shell-bottom-safe: env(safe-area-inset-bottom, 0px);
  }
}
:root {
  --shell-top-inset: 0px;
}
body.hasTopBar {
  --shell-top-inset: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px));
}
@include breakpoint(lg) {
  body:not(.hasTopBarDesktop) {
    --shell-top-inset: 0px;
  }
  body.hasTopBarDesktop {
    --shell-top-inset: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px));
  }
}
```

- "Content that must clear the pill uses `padding-bottom: var(--shell-bottom-inset)` (0 at lg and on opt-out routes). Fixed/sticky bottom elements use `bottom: var(--shell-bottom-inset); padding-bottom: calc(<own padding> + var(--shell-bottom-safe))` … before merging, run `grep -rl -E 'position: (sticky|fixed)' src --include='*.scss' | xargs grep -ln 'bottom: 0'` and make sure every hit pads. Measured shells read `#shell-bottom-probe.offsetHeight`. Anything offset from the top uses `--shell-top-inset` … the TopBar itself uses its private height."
- "**The TopBar's own height never reads `--shell-top-inset`** … it uses a private `--top-bar-height: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px))`."
- `.content { padding-bottom: var(--shell-bottom-inset) }` is the only in-flow consumer; probe: `#shell-bottom-probe { position: fixed; bottom: 0; left: 0; width: 1px; height: var(--shell-bottom-inset); visibility: hidden; pointer-events: none; }`

**Z-tier table (spec §2; numeric tokens only)**

| Tier                                                                          | Token (value)                      | Consumers after SP1                                                                                                                    |
| ----------------------------------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| page sticky bars (purchase, cart, wizard footer, compose, onboarding footers) | raw ≤ 100, untouched               | lifted by `bottom: var(--shell-bottom-inset)`                                                                                          |
| TopBar (sticky)                                                               | `--z-400` (100)                    | new                                                                                                                                    |
| filter strip                                                                  | `--z-500` (150)                    | reserved for SP2                                                                                                                       |
| BottomTabBar                                                                  | `--z-600` (300)                    | new                                                                                                                                    |
| sheet scrim / panel                                                           | `--z-700` / `--z-800` (400 / 410)  | `BottomSheet`, `NavGateSheet`, `ContextSheet`, `SearchOverlay`, `FilterPanel` mobile overlay, account popover, `DesktopSearchDropdown` |
| modal scrim / panel                                                           | `--z-900` / `--z-1000` (500 / 510) | `Modal`, `SlidePanel`, create/edit wizard `.savingOverlay`                                                                             |
| toast                                                                         | `--z-1100` (600)                   | `Toast`                                                                                                                                |
| tooltip                                                                       | `--z-1200` (700)                   | `Tooltip` (was `--z-600`)                                                                                                              |
| lightboxes                                                                    | raw 9999                           | untouched until SP3                                                                                                                    |

**CI gates** (spec §9): "one PR each to `main`; CI green: lint, stylelint, typecheck, format:check, test:run, build" → `pnpm lint`, `pnpm lint:styles`, `pnpm typecheck`, `pnpm format:check`, `pnpm test:run`, `pnpm build`. "**CI format gate** covers `docs/**/*.md` and every CLAUDE.md; every doc change must be Prettier-clean." Prettier: `singleQuote`, `trailingComma: all`, `printWidth: 100`. "No step depends on a schema change or a new endpoint; each is a single revert."

**Testing** (spec §10): "Vitest + happy-dom, `cleanup()` + `vi.clearAllMocks()` in `beforeEach`, `fireEvent` (no user-event installed), `/// <reference types="@testing-library/jest-dom" />`, tests in `__tests__/index.test.tsx`, mock `@/features/auth/context` with a `vi.hoisted` state object, mock `next/navigation` (`usePathname`, `useRouter`, `useSearchParams`), mock services (not hooks you own) behind a fresh `QueryClient({ retry: false })`, drive the real `useContextStore` with `setState`/`reset()`, mock `@/libs/supabase/realtime.subscribeToTable`, create `#modal-root` before rendering sheets/modals." `vitest.setup.mts` already mocks `next/image` → `<img>` and `next/link` → `<a>` globally.

---

## Execution rules

- **All eight steps land on `feature/ui-overhaul-sp1-navigation-shell`, not `main`.** (The plan was written for incremental commits straight to `main`; that was superseded on 2026-09-02 — every SP1 commit now goes on the feature branch and nothing is pushed until the user asks.) One commit per task (the commit step in each task), one `pnpm` CI-equivalent run at the end of each step (`pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build`).
- Tasks are numbered `Task {step}.{n}` and run in order; a task's **Interfaces** block names exactly what it may rely on from earlier tasks.
- Never leave a step half-landed: if a task cannot be completed, revert to the last green commit of that step before stopping.
- Prettier checks `docs/**/*.md`; run `pnpm exec prettier --write` on any doc you touch.

---

## Steps

Each step is one reviewable unit on the feature branch (originally scoped as one PR each to `main`). Open the step file for its tasks; every step file is self-contained apart from this index and `2026-09-02-redesign-sp1-navigation-shell/contract.md`.

The per-task `- [ ]` checkboxes in the step files are **not** a progress record — they are the plan as written, and they stay unticked. Live progress is the Status section above, backed by `git log` and the published ledger it cites.

| Step | File                                                                                                                                          | Tasks | Ships                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------- | --------- | ---- | ---- | --------------- | ---------------------------------------------------------------------------------------- |
| 1    | [Foundations, no visible layout change](2026-09-02-redesign-sp1-navigation-shell/step-1-foundations-no-visible-layout-change.md)              | 14    | Lands every SP1 prerequisite behind unchanged UI: shell inset tokens + body-class rules + skip-link styles + z-tier table in globals, `useIsMounted`/`useMediaQuery`/probe-aware `useAvailableHeight`, uSES `useRecentSearches`, `useShopPermissions.isPending`, `enabled` params on six data hooks with the new `['notifications','list',limit]` key and prefix-based mark-read updaters, and the primitive extensions (Modal `returnFocusTo`, BottomSheet `inert`/Close/`initialFocusRef`, PageHeader `backHref/titleAs/as`, Avatar `hasDot/decorative`, KpiStatTile `trend?/isLoading`, QuickActionCard `badgeLabel`, InlineBanner `announce`, Sparkline CSS colour, CartIcon `tone`). |
| 2    | [Extract session/auth](2026-09-02-redesign-sp1-navigation-shell/step-2-extract-session-auth.md)                                               | 12    | Creates `src/features/shell` (types, constants, the pure route registry, `useAuthModalStore` + `useShellStore` with `continueWith`/`pendingSell`, `sanitizeReturnTo`, `useLogout`, `SessionEffects`, `AuthQueryListener`, `AuthModals`) and mounts the three components in the root layout under `<Providers>`, with only `AuthQueryListener` inside `<Suspense fallback={null}>` (the root "Loading..." fallback is deleted).                                                                                                                                                                                                                                                            |
| 3    | [Browse landing + dead links + search keyboard](2026-09-02-redesign-sp1-navigation-shell/step-3-browse-landing-dead-links-search-keyboard.md) | 12    | Step 3 gives the Browse tab a real destination and removes every dead end the shell will point at: `/search` stops redirecting to `/` and renders a new `BrowseLanding` (h1, `SearchPill`, shared recent searches, 10 category link tiles) when there is no `q` and no filter; `/listings` → `/search`, `/register` → `/?register=true` (interim until step 4's `SellCta`), the cart's `/auth/login` link and the `MessageButton`/`FollowButton` guest toasts all become `useAuthModalStore.getState().openLogin()`.                                                                                                                                                                      |
| 4    | [Bottom bar under the old navbar](2026-09-02-redesign-sp1-navigation-shell/step-4-bottom-bar-under-the-old-navbar.md)                         | 13    | Ships the floating BottomTabBar (TabBarItem ×4 + SellFab), the shell decision hooks (useShellConfig, useKeyboardOpen, useShellBadges, useTabItems, useSellEntry), the NavGateSheet + SellEntryController (hoisted SellerOnboardingModal, pendingSell continuation) and SellCta on /sell, then wraps the app in AppShell — which still renders the old Navbar in its header slot, owns the single main#main-content, toggles body.hasBottomBar/hasTopBar/hasTopBarDesktop from the step-2 registry and renders the SearchOverlay once.                                                                                                                                                     |
| 5    | [Dashboard shell](2026-09-02-redesign-sp1-navigation-shell/step-5-dashboard-shell.md)                                                         | 8     | Step 5 makes the dashboard scroll with the document (no fixed-height `.mainContent`, lg min-height from `--shell-top-inset`, md icon rail kept), turns SideNav into a labelled `Dashboard` landmark with `aria-current`, Notifications (both lists) and Payouts (member sellers) items on `--surface-page` with no `!important`, adds the deep-linkable `/dashboard/notifications` page (mark-all-read optimistic on the `['notifications','list',20]` entry, Load more in steps of 20 up to the 100 cap, `keepPreviousData` so rows never flash), and replaces the only `router.back()` in `src` with an explicit `/dashboard/listings` exit in EditWizard.                              |
| 6    | [Account hub](2026-09-02-redesign-sp1-navigation-shell/step-6-account-hub.md)                                                                 | 13    | Ships the zero-endpoint Account Hub on /dashboard (derive-hub-stats reducers, useHubSummary enabled-matrix, seven hub components, ShopUpgradePrompt trigger + 30-day snooze), the global context switcher (useContextSwitch, ContextSwitcher listbox, ContextSheet mounted in AppShell), the two listing-detail "Switch" buttons and the account-page owns-shops fix.                                                                                                                                                                                                                                                                                                                     |
| 7    | [TopBar swap](2026-09-02-redesign-sp1-navigation-shell/step-7-topbar-swap.md)                                                                 | 11    | Step 7 replaces the legacy Navbar inside AppShell with the registry-driven TopBar (brand on the green bar, parchment detail bar with back link + title below lg on dashboard routes, minimal logo-only bar on linear flows), built from three new presentational/shell pieces: PrimaryNav (lg text row reusing useTabItems + SellFab pill), SiteSearch (the Navbar combobox moved verbatim and restyled for the green bar) and AccountTrigger/AccountMenu (hub link below lg, non-modal dialog popover at lg) fed by the new useShellIdentity hook.                                                                                                                                       |
| 8    | [Docs + showcase](2026-09-02-redesign-sp1-navigation-shell/step-8-docs-showcase.md)                                                           | 11    | Step 8 ships no product behaviour: it replaces the static SVG navigation mock in the dev showcase (§02) with the real shell chrome — three `TopBar` variants, a framed `BottomTabBar` + `SellFab`, `NavGateSheet` triggers, `AccountTrigger` state swatches and account-hub tiles with fixtures — and brings every document that still describes the old Navbar (root `CLAUDE.md`, `features/shell                                                                                                                                                                                                                                                                                        | context | notifications | dashboard | auth | cart | recently-viewed | shops` CLAUDE.md, the ui-tester agent, the launch checklist) in line with the SP1 shell. |

## Appendix A — Interface contract

The binding names and TypeScript signatures every step codes against: [`2026-09-02-redesign-sp1-navigation-shell/contract.md`](2026-09-02-redesign-sp1-navigation-shell/contract.md).
