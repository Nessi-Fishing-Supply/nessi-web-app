# UI Overhaul SP2 — Home + Browse Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign Nessi's front door and browse surfaces against the design system — Home as a
nine-block editorial page, `/search` filtering live and in place, `/category/[slug]` on a shared
results surface, a listing card that works at phone density, and the site footer no phase owned.

**Architecture:** Five stages in dependency order. The listing card is rebuilt first because every
other surface consumes it; the editorial data layer lands second because Home cannot be composed
without it; then Home, then search, then category and the footer. Stages 1 and 2 change no page's
appearance — nothing looks different until stage 3.

**Tech Stack:** Next.js 16 App Router (RSC + Suspense streaming), Supabase (Postgres + RLS),
Tanstack Query, Zustand, SCSS Modules, Vitest + Testing Library, Playwright for browser measurement.

**Spec:** [`docs/superpowers/specs/2026-09-08-redesign-sp2-home-browse-design.md`](../specs/2026-09-08-redesign-sp2-home-browse-design.md)
— the plan argues from the spec; read both.

**Interface contract:** [`2026-09-08-redesign-sp2-home-browse/contract.md`](./2026-09-08-redesign-sp2-home-browse/contract.md)
— every name and type crossing a stage boundary. Read it before any step file.

## Global Constraints

Copied verbatim from the project's standing rules. Every task's requirements implicitly include this
section.

- **American spelling everywhere** — code, comments, copy, commit messages. `color`, `behavior`,
  `center`, `organize`, `analyze`, `initialize`, `license`, `gray`, `labeled`, `while` (not
  `whilst`). Never change standard identifiers (`aria-labelledby`, CSS `behavior`).
- **Mobile-first.** Smallest screen first, then `@include breakpoint()` upward. Never a `max-width`
  media query. The one permitted raw media query is `@media (prefers-reduced-motion: reduce)`.
- **No raw design values anywhere in `src/`.** A stylelint rule fails the build on a raw hex, a raw
  `font-weight`, a raw duration, or a `var()` the codebase never defines. If a value has no token,
  add the token first.
- **A bare `//` line fails stylelint.** Separate comment paragraphs with a blank line.
- **Every interactive element:** visible `:focus-visible`, minimum 44×44px tap target on mobile,
  `aria-label` when icon-only, `aria-busy` when loading.
- **Every image:** `next/image`, never a raw `<img>`; always `sizes`; always `alt` (empty for
  decorative); `priority` only on the LCP candidate.
- **kebab-case** file and folder names, enforced by `eslint-plugin-check-file`.
- **Every API route handler** needs a description comment above `export async function`, written for
  a product person.
- **A behavior test asserts behavior.** `vitest.config.mts` sets no `css` option, so a CSS-module
  import is an identity proxy — `styles.foo === 'foo'` for any key, real or misspelled. Asserting an
  element carries `styles.someClass` tests the proxy, not the code. Never write one.
- **Never put a DOM node inside `toMatchObject`/`toEqual`.** Structural equality recurses through
  `parentNode` into the whole document and spins forever with no failure message. Assert nodes with
  `toBe`.
- **Every new test must be proven to fail** against the unfixed code before it counts.
- **Dev server:** `pnpm dev -p 3000`. A second local project competes for the port.
- **Gates, all six:** `pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check &&
pnpm test:run && pnpm build`.
- **Nothing is pushed.** All work stays on `feature/ui-overhaul-sp1-navigation-shell`.

## Execution rules

1. **Locate by content, never by line number.** This program has already lost a day to a plan whose
   line anchors rotted against its own repo. Every anchor in the step files is a quoted string.
2. **Re-read a file before editing it.** Earlier steps in the same stage may have moved things.
3. **Run the failing test first.** A test that has never failed is not evidence.
4. **Commit per task**, with the message given in the step file.
5. **Stop and ask** rather than guessing when a step's anchor is missing — that means the plan has
   rotted and the discrepancy matters more than the task.

## File structure

Created:

| Path                                               | Responsibility                                       |
| -------------------------------------------------- | ---------------------------------------------------- |
| `src/features/editorial/services/editorial.ts`     | Server queries + fallback chain for the six blocks   |
| `src/features/editorial/types.ts`                  | `FeaturedListing`, `HighlightShop`, `MakerStory`     |
| `src/features/editorial/hooks/use-species.ts`      | Species list into `/search?species=`                 |
| `src/components/layout/footer/`                    | Site footer, mounted by `AppShell`                   |
| `src/components/layout/reveal/`                    | Fail-open staggered reveal wrapper                   |
| `src/features/listings/components/results-grid/`   | Shared results surface (grid, skeleton, empty, page) |
| `src/features/listings/components/browse-search/`  | The one `/search` client surface                     |
| `src/app/(frontend)/terms,/privacy,/about`         | Stub legal routes so footer links resolve            |
| `supabase/migrations/*_add_editorial_content.sql`  | Schema + RLS                                         |
| `supabase/migrations/*_seed_editorial_content.sql` | Droppable seed                                       |

Modified: `listing-card` (composition, density, scroll-snap, stretched link), `app-shell` (footer),
`config/routes.ts` (`footer` on `ShellConfig`), `(frontend)/page.tsx` (Home → server component),
`search/page.tsx` + `search-results.tsx` (collapse into `BrowseSearch`), `category-browse.tsx`
(adopt `ResultsGrid`), `api/listings/search/route.ts` (seller join).

Deleted: `browse-landing/` (absorbed into `BrowseSearch`).

## Stages

Each stage is its own step file in
[`2026-09-08-redesign-sp2-home-browse/`](./2026-09-08-redesign-sp2-home-browse/). They are written
just-in-time — the contract locks every cross-stage interface up front, so a later step file cannot
drift from an earlier one, but its task detail is written against the tree as it actually stands when
that stage begins rather than as predicted five stages earlier. That is a deliberate response to this
program's own recorded failure mode.

| #   | Stage                | Deliverable                                                                                            | Closes                     |
| --- | -------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------- |
| 1   | Card foundations     | Rebuilt `ListingCard`: DS composition, compact density, scroll-snap photos, stretched link, anchor fix | CF-46, CF-50, CF-54        |
| 2   | Editorial data layer | Migrations, RLS, seed, services, fallback chain. No UI.                                                | —                          |
| 3   | Home                 | Nine blocks, server component, Suspense boundaries, reveal                                             | CF-47, CF-51, CF-52, CF-53 |
| 4   | Search               | `BrowseSearch` + `ResultsGrid`, live in-place filtering                                                | CF-48, CF-49               |
| 5   | Category + footer    | Category on `ResultsGrid`; footer in `AppShell`; stub routes; checklist                                | —                          |

## Verification (run before the phase is called done)

```bash
pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build
```

Browser-measured, because jsdom has no layout engine and that is how the runaway grid hid:

- `scrollWidth <= clientWidth` at 320 / 375 / 390 on `/`, `/search`, `/category/[slug]`
- Every card control ≥ 44×44 at 375
- Contrast computed on every new surface; the featured hero held to the Phase 0 standard — it must
  pass against a **pure white photograph**, because it sits over a seller's upload
- The reveal verified with JavaScript disabled, proving it fails open rather than leaving the page
  blank
- ⌘-click on a listing card opens a new tab

## Risks carried from the spec

| Risk                                             | Mitigation                                                              |
| ------------------------------------------------ | ----------------------------------------------------------------------- |
| Nine blocks reads as a brochure                  | Build then subtract; `SocialProofStrip` cut first                       |
| Seeded content mistaken for real data            | One clearly-headed seed file, resolved by lookup, deletable in one step |
| Removing Swiper regresses desktop photo browsing | Arrows retained under `(hover: hover) and (pointer: fine)`              |
| Compact card becomes a maintained fork           | One component, one `data-density` attribute                             |
| Footer stubs ship, legal copy never written      | Launch-checklist entry marked a blocker                                 |
