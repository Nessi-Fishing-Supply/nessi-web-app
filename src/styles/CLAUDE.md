# Styles

## Mobile-First Approach

Nessi is a consumer marketplace where the majority of traffic comes from mobile devices. **Every component must be styled mobile-first** — write base styles for the smallest viewport, then layer on enhancements at wider breakpoints.

### Rules

1. **Base styles = mobile styles.** The un-media-queried CSS is what phones see (design at 375px, verify at 320px). No exceptions.
2. **Scale up with `@include breakpoint()`.** Use the project's `min-width` mixin to add tablet/desktop overrides:

   ```scss
   @use '@/styles/mixins/breakpoints' as *;

   .card {
     padding: var(--spacing-400);
     flex-direction: column;

     @include breakpoint(md) {
       padding: var(--spacing-600);
       flex-direction: row;
     }
   }
   ```

3. **Never use `max-width` media queries.** They indicate desktop-first thinking. If you find yourself writing one, refactor: make the mobile layout the default, then override upward.
4. **Never use `@media (min-width: ...)` directly.** Always use `@include breakpoint()`. The values live in `mixins/breakpoints.scss`:
   - `xs` — 320px (smallest supported phone)
   - `sm` — 375px (the design baseline)
   - `md` — 768px (tablets)
   - `lg` — 1024px (desktop — the app shell's "desktop" breakpoint for every chrome decision)
   - `xl` — 1280px (wide desktops)
5. **The one permitted raw media query is `@media (prefers-reduced-motion: reduce)`.** Wrap every transition and animation you add in one (precedent: `create-wizard.module.scss`).
6. **Test the narrowest case first.** When writing or reviewing styles, start at 320px and work upward.

### Common Patterns

**Stacked-to-horizontal layouts:**

```scss
.container {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-300);

  @include breakpoint(md) {
    flex-direction: row;
    gap: var(--spacing-400);
  }
}
```

**Single-to-multi-column grids:**

```scss
.grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--spacing-300);

  @include breakpoint(md) {
    grid-template-columns: repeat(2, 1fr);
  }

  @include breakpoint(lg) {
    grid-template-columns: repeat(3, 1fr);
  }
}
```

**Touch-friendly tap targets:** interactive elements are at least 44×44px on mobile (`--min-touch-target`). Use padding, not text length, to reach it.

**Typography scales automatically.** `--font-size-1200`–`--font-size-1500` grow at `md` (`variables/typography.scss`). Use the `--font-size-*` custom properties — never raw `font-size` values.

**Spacing uses the numeric scale.** Use `--spacing-*` tokens (`--spacing-50` = 2px … `--spacing-1200` = 160px, plus `--spacing-page-sm|md|lg`) for all padding, margins and gaps. Gutters: `--spacing-400` mobile → `--spacing-600` at md → `--spacing-700` at lg; section gap `--spacing-700`; card padding `--spacing-400`.

### What to Avoid

- **Fixed widths** (`width: 800px`) — use `max-width` with percentage or viewport-relative fallbacks.
- **Hover-only interactions** — touch devices have no hover. Pair `:hover` with `:focus-visible`.
- **Overflow hidden without thought** — small screens clip content easily.
- **Desktop-first refactoring** — if existing code uses `max-width` queries, refactor it to mobile-first when you touch that file.
- **Hand-written vendor prefixes** — stylelint's `property-no-vendor-prefix` rejects them; Next's autoprefixer emits `-webkit-` variants.
- **Hardcoded chrome heights** — never 56 / 60 / 64 / 44px; use `--height-nav-top`, `--height-nav-bottom`, `--height-purchase-bar`, `--min-touch-target`.
- **Hardcoded layout widths, icon sizes or indicator dots** — use `--width-*` / `--size-*` (`heights.scss`) instead of raw pixel values. The only literals still correct are `env(safe-area-inset-*)` (a browser API, not a design value), the `1px` clip rectangle inside the `.sr-only` idiom, and values built with `calc()` from existing tokens.

## Design Token System

All visual values come from CSS custom properties defined in `src/styles/variables/`:

| File              | Tokens                                                                                                                                                                                                                                                                                                                                                                                  | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `colors.scss`     | `--color-{primary,accent,surface,destructive,neutral}-100…900`, `--color-{success,warning,error,info}-{100,200,500,700}`, `--color-white`, `--surface-*`, `--scrim*`                                                                                                                                                                                                                    | Backgrounds use the semantic surfaces: page `--surface-page`; cards, tiles, lists, sheets `--surface-raised`; modals, menus, dropdowns, inputs, slide panels `--surface-overlay`; inset wells `--surface-sunken`; green bar `--surface-nav`; glass pill `--surface-nav-pill`. `--color-white` only for the toggle knob. Full-screen overlay tints: `--scrim` is neutral-900 at 50% for modals, sheets and panels; `--scrim-strong` is true black at 95% for lightboxes only. Decorative photo overlays and box-shadow tints are deliberately not tokenized — they use many one-off opacities. |
| `spacing.scss`    | `--spacing-50…1200`, `--spacing-page-{sm,md,lg}`                                                                                                                                                                                                                                                                                                                                        | 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 160px                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `typography.scss` | `--font-family-{sans,serif}`, `--font-size-100…1500` (+ `750`), `--font-weight-300…700`, `--line-height-100…500`, `--letter-spacing-100…500`                                                                                                                                                                                                                                            | 9px → 40px; `750` = 16px, sits between `700`/`800`; `1200`–`1500` grow at `md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `radius.scss`     | `--radius-100…800`, `--radius-circle`                                                                                                                                                                                                                                                                                                                                                   | 4, 6, 8, 10, 12, 16, 24, 999px, 50%                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `shadows.scss`    | `--shadow-100…500`, `--shadow-sell`, `--shadow-focus-{primary,accent,error}`, `--focus-ring-offset`                                                                                                                                                                                                                                                                                     | Five elevations plus the Sell FAB glow, focus rings and the focus-ring offset (2px)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `animations.scss` | `--duration-100…500`, `--easing-{out,in,spring,linear}`, `--transition-{basic,smooth,bounce,color}`, `--blur-glass`                                                                                                                                                                                                                                                                     | Wrap motion in `prefers-reduced-motion: reduce`; `--blur-glass` (20px) is the translucent bottom bar's backdrop blur                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `heights.scss`    | `--height-nav-top` (56px), `--height-nav-bottom` (60px), `--height-filter-strip`, `--height-btn-{lg,md,sm,xs}`, `--height-input(-sm)`, `--height-purchase-bar` (80px), `--min-touch-target` (44px), `--width-{sidebar-rail,sidebar,menu,phone-frame,modal,pill-max,panel,search-dropdown,prose,sheet,column,page-max}`, `--size-{fab,icon-sm,icon-md,icon-lg,dot,dot-lg,grabber-width}` | Chrome and control heights, plus fixed component/container widths (64px–1200px) and icon/indicator sizes (8px–48px)                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `z-index.scss`    | `--z-100…1200`                                                                                                                                                                                                                                                                                                                                                                          | See the tier table below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

**Do not hardcode colors, spacing, font sizes, or shadows.** Always use the corresponding token. If a new value is needed, add it to the appropriate variables file first.

### Z-index tiers

**Canonical source: the header comment in `src/styles/variables/z-index.scss`**, which sits next to the
values and carries the full detail (which components occupy each tier, and why the sticky-bar tiers split
by route). The table below is a quick reference — if it disagrees with that file, the file is right.

| Tier                                                                                                                              | Token                          | Value     |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | --------- |
| page sticky bars (purchase, cart, wizard footer, compose, onboarding)                                                             | raw ≤ 100 (untouched)          | —         |
| _reserved / unused_ — TopBar was moved off this tier                                                                              | `--z-400`                      | 100       |
| filter strip (reserved for SP2)                                                                                                   | `--z-500`                      | 150       |
| BottomTabBar                                                                                                                      | `--z-600`                      | 300       |
| TopBar (sticky) — **must outrank BottomTabBar**, see below                                                                        | `--z-700`                      | 400       |
| sheet scrim / panel (BottomSheet, NavGateSheet, ContextSheet, SearchOverlay, FilterPanel, account popover, DesktopSearchDropdown) | `--z-700` / `--z-800`          | 400 / 410 |
| modal scrim / panel (Modal, SlidePanel, wizard saving overlays)                                                                   | `--z-900` / `--z-1000`         | 500 / 510 |
| toast                                                                                                                             | `--z-1100`                     | 600       |
| tooltip                                                                                                                           | `--z-1200`                     | 700       |
| lightboxes                                                                                                                        | raw 9999 (untouched until SP3) | 9999      |

**Do not move TopBar back to `--z-400`.** `position: sticky` always creates a stacking context (CSS
Position L3), independent of z-index, so anything nested inside TopBar is capped at TopBar's own
root-level tier no matter what z-index it declares locally. With TopBar on `--z-400` (100), the account
popover and DesktopSearchDropdown never actually reached the `--z-800` they declare, and BottomTabBar's
real `--z-600` (300) painted over them wherever the two overlap — md to lg, before BottomTabBar hides.
TopBar shares the sheet-scrim tier deliberately; a tie resolves in the scrim's favor anyway, because the
scrim portals to `#modal-root`, which sits later in the DOM.

Two documented exceptions live in the source header: page sticky bars stay at raw ≤ 100 whether or not the
route keeps the bottom tab bar (they differ only in how they clear it — `bottom: var(--shell-bottom-inset)`
vs `bottom: 0`, both padding with `--shell-bottom-safe`), and lightboxes keep raw `9999`, so a toast under
an open lightbox renders behind it.

### Shell insets

Defined in `globals.scss`; the app shell toggles them through body classes (`hasBottomBar`, `hasTopBar`, `hasTopBarDesktop`). `--shell-bottom-inset` and `--shell-top-inset` are `0px` in server HTML and on opt-out routes; `--shell-bottom-safe` is not — its `:root` default is `env(safe-area-inset-bottom, 0px)`, which resolves to a nonzero value on notched devices by design.

- `--shell-bottom-inset` — how far a fixed element must sit above the viewport bottom to clear the floating tab bar.
- `--shell-bottom-safe` — the safe-area padding a bottom-anchored element adds itself (`env(safe-area-inset-bottom)` when there is no pill, `0px` under it).
- `--shell-top-inset` — the sticky TopBar's height for top-anchored content (route-aware; the TopBar itself never reads it).
- `--shell-pill-clearance` — internal helper: pill height + 16px offset + 12px breathing room; consumers use `--shell-bottom-inset`.

Rules: in-flow content that must clear the pill uses `padding-bottom: var(--shell-bottom-inset)`; fixed/sticky bottom elements use `bottom: var(--shell-bottom-inset); padding-bottom: calc(<own padding> + var(--shell-bottom-safe))`; anything offset from the top uses `--shell-top-inset`. Before merging, run `grep -rlE 'position: (sticky|fixed)' src --include='*.scss' | xargs grep -lnE '^\s*bottom: 0'` and make sure every hit pads with `--shell-bottom-safe`. Measured shells read `#shell-bottom-probe.offsetHeight` through `useAvailableHeight`.

## File Organization

- `globals.scss` — Imports all variables, mixins, and utilities; owns `.sr-only` and the shell inset rules. Imported once in the root layout. (The skip link is not global — `AppShell` owns it as a module class.)
- `mixins/breakpoints.scss` — The `breakpoint()` mixin. This is the only way to write media queries.
- `variables/` — Design tokens as CSS custom properties on `:root`.
- `utilities/` — Global styles for forms, tables, typography, and third-party overrides (Swiper).

Component styles live alongside their components as `*.module.scss` files, not in this directory.
