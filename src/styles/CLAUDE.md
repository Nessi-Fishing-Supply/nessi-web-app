# Styles

## Mobile-First Approach

Nessi is a consumer marketplace where the majority of traffic comes from mobile devices. **Every component must be styled mobile-first** — write base styles for the smallest viewport, then layer on enhancements at wider breakpoints.

### Rules

1. **Base styles = mobile styles.** The un-media-queried CSS is what phones see (design at 375px, verify at 320px). No exceptions.
2. **Scale up with `@include breakpoint()`.** Use the project's `min-width` mixin to add tablet/desktop overrides:

   ```scss
   @use '@/styles/ds' as *;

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
5. **The one permitted raw media query is `@media (prefers-reduced-motion: reduce)`.** `globals.scss` now ships a global reduced-motion reset that covers every element, so a component no longer has to write one just to stop its motion — see [Reduced motion](#reduced-motion). Write a per-component block only when the motion should degrade to something other than "instant" (precedent: `bottom-sheet.module.scss`).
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
  grid-template-columns: minmax(0, 1fr);
  gap: var(--spacing-300);

  @include breakpoint(md) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @include breakpoint(lg) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
```

**Grid tracks: `minmax(0, 1fr)`, and gate every fixed minimum behind a breakpoint.** A bare `1fr` is
`minmax(auto, 1fr)`, and that `auto` minimum is the item's min-content width — one wide child (a Swiper
carousel, a long unbroken string) grows the track past the viewport. A `minmax(240px, …)` track is worse:
it cannot shrink below 240px at all. Either way the document ends up wider than the screen, and on a phone
the browser widens the LAYOUT viewport to fit it — which is what `position: fixed` anchors to, so the
TopBar and the bottom pill go off-screen with the overflow. This is not hypothetical:
`src/components/layout/grid/grid.module.scss:11` used a bare `1fr` at the base, home measured 33,554,424px
wide at a 390px viewport, and the pill rendered 2,452px below anything on screen
(`.superpowers/sdd/2026-09-02-redesign-sp1-navigation-shell/progress.md:824`).

```scss
// Not this — the `auto` minimum hidden inside `1fr` lets one wide child stretch the track
.grid {
  grid-template-columns: 1fr;
}

// Nor this — 240px + anything is already wider than a 320px phone
.layout {
  grid-template-columns: var(--width-sidebar) 1fr;
}

// This — zero minimum at the base; fixed tracks only where there is room for them
.layout {
  grid-template-columns: minmax(0, 1fr);

  @include breakpoint(lg) {
    grid-template-columns: var(--width-sidebar) minmax(0, 1fr);
  }
}
```

Nothing in CI can see this. `1fr` is valid CSS, so Sass, stylelint, eslint, `tsc` and `next build` all
compile it happily, and vitest/happy-dom has no layout engine to lay anything out in. The
`html, body { overflow-x: clip }` guard (`src/styles/globals.scss:124`) contains the blast radius but is
not the fix — the overflowing element is still clipped. Check in a real browser at 320px and 390px:
`document.documentElement.scrollWidth <= document.documentElement.clientWidth`.

**Touch-friendly tap targets:** interactive elements are at least 44×44px on mobile (`--min-touch-target`). Use padding, not text length, to reach it.

**Typography scales automatically.** `--font-size-1200`–`--font-size-1500` grow at `md` (`tokens.scss`, responsive overrides at the bottom). Use the `--font-size-*` custom properties — never raw `font-size` values.

**Spacing uses the numeric scale.** Use `--spacing-*` tokens (`--spacing-50` = 2px … `--spacing-1200` = 160px, plus `--gutter-page-sm|md|lg`) for all padding, margins and gaps. Gutters: `--spacing-400` mobile → `--spacing-600` at md → `--spacing-700` at lg; section gap `--spacing-700`; card padding `--spacing-400`.

### What to Avoid

- **Fixed widths** (`width: 800px`) — use `max-width` with percentage or viewport-relative fallbacks.
- **Hover-only interactions** — touch devices have no hover. Never write `:hover` by hand; see [Interaction states](#interaction-states).
- **Overflow hidden without thought** — small screens clip content easily.
- **Desktop-first refactoring** — if existing code uses `max-width` queries, refactor it to mobile-first when you touch that file.
- **Hand-written vendor prefixes** — stylelint's `property-no-vendor-prefix` rejects them; Next's autoprefixer emits `-webkit-` variants.
- **Hardcoded chrome heights** — never 56 / 60 / 64 / 44px; use `--height-nav-top`, `--height-nav-bottom`, `--height-purchase-bar`, `--min-touch-target`.
- **Hardcoded layout widths, icon sizes or indicator dots** — use `--width-*` / `--size-*` (`tokens.scss`) instead of raw pixel values. The only literals still correct are `env(safe-area-inset-*)` (a browser API, not a design value), the `1px` clip rectangle inside the `.sr-only` idiom, and values built with `calc()` from existing tokens.

## Architecture: one token library, one entry, no literals

```
src/styles/
  tokens.scss     THE master library. Every design value, in three tiers. Emitted once as :root
                  custom properties by globals.scss. Nothing else may @use it.
  ds.scss         THE entry for every stylesheet: `@use '@/styles/ds' as *;` forwards every mixin
                  and the breakpoint scale. It emits no CSS.
  mixins/         breakpoints, typography, text, field, layout, surface, list, control, a11y,
                  touch-target, interaction — each file documents its signatures at the top.
  globals.scss    Once per app: normalize, tokens, base elements, .sr-only, shell insets, utilities.
  utilities/      Global element and third-party styles (forms, tables, typography, Swiper).
```

**The rule: components consume semantic tokens and mixins; no literals.** A module starts with
exactly `@use '@/styles/ds' as *;`, reads tier-2/3 tokens with `var(--…)`, and writes no number with
a unit, no raw palette step and no hex. Three stylelint rules hold that (`pnpm lint:styles`):

| Rule                         | Fails on                                                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `nessi/no-literal-values`    | a length, opacity, line-height, z-index or line-clamp literal outside `tokens.scss`                              |
| `nessi/semantic-colors-only` | `var(--color-<ramp>-<step>)` / `var(--color-white)` outside `src/styles/` (use the role token)                   |
| `nessi/ds-entry-only`        | any `@use` / `@import` other than `@/styles/ds` (and `sass:*`); `tokens.scss` loaded anywhere but `globals.scss` |

The rules apply to **every** stylesheet under `src/`, hover, press and focus rules included. There
is no exemption list: the refactor's baseline was emptied and deleted when the last wave landed
(2026-12-03). The only file the literal rule skips is `tokens.scss` itself; the color rule also
skips the rest of `src/styles/`, where palette steps become roles (the interaction mixins).

`pnpm lint:styles` also runs `scripts/check-unused-tokens.mjs` (`pnpm lint:tokens`: a tier-2/3
token nothing reads fails — a token is added in the same change as its first reader),
`scripts/check-dead-classes.mjs` (a class no importer can reach fails) and
`scripts/scss-budget.mjs` (`pnpm lint:budget`: total SCSS code lines may not pass the recorded
figure plus 2%, and no module may pass 400 code lines). CI runs `lint:styles` and `lint:css-keys`.

### The three tiers (`src/styles/tokens.scss`)

| Tier           | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Who reads it                                                                                            |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1 — Primitives | Ramps of raw values: `--color-{primary,accent,surface,destructive,neutral}-100…900`, status ramps, `--spacing-50…1200`, `--font-size-100…1600`, `--font-weight-*`, `--line-height-none/100…500`, `--letter-spacing-*`, `--radius-100…800`, `--border-width-{hairline,field,strong,heavy,ring}`, `--opacity-*`, `--shadow-*`, `--blur-*`, `--size-icon-100…700`, `--dimension-{3xs…5xl}` (140–900px), `--z-200…1200`, `--duration-*`, `--easing-*`, `--scale-*`                                                                                                                                  | tiers 2–3; spacing, type, radius, shadow, border-width and dimension steps are read directly by modules |
| 2 — Semantic   | Roles, each a `var()` of tier 1: `--text-*` (incl. `--text-on-{fill,nav,brand,dark,photo}-*`), `--icon-*`, `--surface-*`, `--scrim*`, `--film-*` (photo films and their gradients), `--gradient-*`, `--fade-footer`, `--border-*`, `--hairline`, `--ring-*`, `--fill-*`, `--state-*`/`--tint-*` (interaction), `--focus-ring-*`, `--motion-*`/`--ease-*`/`--transition-*`, `--radius-{card,control,pill}`, `--gutter-page-*`, `--width-*`, `--measure-*`, `--height-{nav-*,viewport-major,hero*}`, `--z-{sticky,nav-bar,top-bar,sheet,modal,viewer,toast,tooltip,local-*}`                      | components                                                                                              |
| 3 — Component  | Sizes several components must agree on: `--min-touch-target`, `--height-btn-*`, `--height-input(-lg)`, `--height-row(-tall)`, `--height-textarea`, `--size-avatar-{xs…3xl}`, `--size-thumb-{2xs…3xl,line}`, `--size-check`, `--size-count`, `--size-arrow`, `--size-toggle-*`, `--size-track*`, `--width-bubble`, `--card-padding`; the condition tiers (`--condition-{tier}-{ground,ink,edge}`); and **single-surface measures** — one component's DS geometry (`--height-gallery`, `--width-order-summary`, `--tooltip-padding-*`, `--filter-tick-*`, …), each with the DS line it implements | components                                                                                              |

Color is never read from tier 1 in a component. Pick the role: ink → `--text-*` (`--icon-*` for a
glyph exempt from 1.4.3), ground → `--surface-*`, line → `--border-*` / `--hairline`, solid mark or
button fill → `--fill-*`. The full raw → role mapping is in the hand-off doc.

A module may still name a local `--{component}-*` custom property (inline-banner's `--banner-*`,
RadioButton's `--radio-card-ground`) to pass a value between its own rules, but only built from
tokens. **A literal never lives in a module, not even with a DS citation**: a value only one
component needs goes in tier 3's "Single-surface measures" in `tokens.scss`, with the DS line it
implements in its comment. Responsive values are tokens too: `--height-hero*`, `--height-textarea`
and `--width-bubble` change at md in the overrides at the bottom of `tokens.scss`, so their readers
write no breakpoint of their own.

### How to add a token

1. Look for an existing token within the DS's rounding (spacing and sizes ±2px, type ±1px). Reuse
   beats a near-duplicate; a merge that changes pixels needs an owner decision.
2. If the ramp lacks the step, add the primitive in tier 1 (raw value, numeric step name).
3. Add the role components will read in tier 2 (or tier 3 for a shared size), as `var()` of tier 1,
   with a one-line comment saying what plays that role.
4. Use it in the same change — `pnpm lint:tokens` fails on a tier-2/3 token nothing reads.
5. A fixed width or height larger than a thumbnail reads the `--dimension-*` ramp. Add a named role
   only when the value has a meaning more than one surface shares (`--width-menu` is
   `--dimension-lg`); add a step to the ramp only when no step is within the DS's rounding.

### Legitimate literals (the allowlist the lint encodes)

`0` in any unit; `none`/`auto`/`inherit`/`currentcolor`/`transparent`; `100%`, and `50%` outside
`border-radius` (use `--radius-circle`); `100vh/vw/dvh/svh/lvh`; `1em` ("as large as the text");
unitless flex factors, `order`, grid lines, `fr`, `repeat()` counts; `%` in `flex`/`flex-basis`,
in `translate()`, `inset()` and positions; `aspect-ratio`; `deg`/`turn`; transform scale factors;
unitless multipliers inside `calc()`; `z-index` −1/0/1 and `opacity` 0/1; keyframe selectors
(`0%`, `50%`) and the scale and opacity factors in a keyframe body (its lengths are tokens: every
one in the codebase reads `--spacing-*`); the `1px` / `-1px` idiom inside the `visually-hidden` mixin; the breakpoint map in `mixins/breakpoints.scss`;
`env(safe-area-inset-*)`; the percentage inside a `color-mix(…, transparent)` tint. That is the
whole list. Durations, delays, photo films (`rgb(0 0 0 / n%)`) and gradients — stops included —
are tokens (`--duration-*`, `--film-*`, `--gradient-*`), written only in `tokens.scss`.

### Mixin catalog (`@use '@/styles/ds' as *;`)

| File                          | Mixins                                                                                                                                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `layout`                      | `stack($gap)`, `cluster($gap, $justify, $wrap, $align)`, `section-header`, `centered-state`, `sticky-action-bar($clears-pill, $ground)`, `sticky-card-footer($inline, $bottom)`, `dashboard-page`, `dashboard-form-page` |
| `text`                        | `truncate`, `line-clamp($lines)`, `meta-text($size)`, `text-error($size)`                                                                                                                                                |
| `field`                       | `field`, `field-label`, `field-shell`, `field-disabled`, `field-help`, `field-error`                                                                                                                                     |
| `surface`                     | `surface-card($ground, $radius, $padding, $border, $elevation)`, `hairline($side, $color)`                                                                                                                               |
| `list`                        | `list-reset`, `scroll-row($snap, $gap)`                                                                                                                                                                                  |
| `control`                     | `button-reset`, `icon-button($shape)`, `spinner($size, $width, $period)`                                                                                                                                                 |
| `a11y`                        | `visually-hidden`, `visually-hidden-focusable`                                                                                                                                                                           |
| `typography`                  | `page-title`, `display-title`, `section-title`, `band-title`, `card-title`, `dialog-title`, `micro-label`, `chip-label`                                                                                                  |
| `interaction`                 | see [Interaction states](#interaction-states)                                                                                                                                                                            |
| `breakpoints`, `touch-target` | `breakpoint($name)`, `touch-target`                                                                                                                                                                                      |

Prefer a shared component over a mixin when one exists:

- `Button` — `href` for a link (server-safe: with no `onClick` or `loading` it hands `next/link` no
  function, so a Server Component can render it), `iconOnly` + `variant="quiet"` for a bare icon
  control, `variant="inverse"` for the ghost on a green or dark band, `className` for placement only.
- `Avatar` — `xs…3xl`, or `size={{ base, md }}` to step up at md; `alt` for what the photo shows;
  `priority` when it is the LCP image (the profile headers).
- `RadioButton` — options may carry a `description` (the option's `aria-describedby`);
  `variant="cards"` for the bordered list of whole-row options; `errorFocus`, `hideLabel`,
  `describedBy`. `Checkbox` — `isRequired` never changes the accessible name.
- `Spinner`, `EmptyState` (`compact`, `action`), `FilterOptionList`, `Divider`, `Skeleton` (token keys).

### Text on sand

Text uses the semantic inks in `tokens.scss`: `--text-primary` (neutral-900), `--text-secondary`
(neutral-700: meta lines, eyebrows, helper text, placeholders) and `--text-accent` (accent-800:
orange kickers and labels). Each clears 4.5:1 on every sand surface and on white
(`pnpm audit:contrast --tokens` checks it). **`--color-neutral-600` and `--color-accent-700` are
not text colors on sand**: neutral-600 measures 3.53:1 on `--surface-page` and 3.95:1 on
`--surface-raised`, accent-700 3.62:1 and 4.05:1 (accessibility audit A-S6, 2026-12-02). They
remain fine for icons, borders, disabled controls (exempt) and text of 24px or more. Group
opacity costs contrast too: dim a row to 0.7 at most, and only over `--text-primary`.

### Z-index tiers

**Canonical source: the z-index comment in `src/styles/tokens.scss`** (tier 2), which sits next to the
values and carries the full detail (which components occupy each tier, and why the sticky-bar tiers split
by route). The table below is a quick reference — if it disagrees with that file, the file is right.

| Tier                                                                                                                              | Token                  | Value     |
| --------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | --------- |
| page sticky bars (purchase, cart, wizard footer, compose, onboarding)                                                             | raw ≤ 100 (untouched)  | —         |
| _reserved / unused_ — TopBar was moved off this tier                                                                              | `--z-400`              | 100       |
| filter strip (reserved for SP2)                                                                                                   | `--z-500`              | 150       |
| BottomTabBar                                                                                                                      | `--z-600`              | 300       |
| TopBar (sticky) — **must outrank BottomTabBar**, see below                                                                        | `--z-700`              | 400       |
| sheet scrim / panel (BottomSheet, NavGateSheet, ContextSheet, SearchOverlay, FilterPanel, account popover, DesktopSearchDropdown) | `--z-700` / `--z-800`  | 400 / 410 |
| modal scrim / panel (Modal, SlidePanel, wizard saving overlays)                                                                   | `--z-900` / `--z-1000` | 500 / 510 |
| photo viewer (full-screen takeover)                                                                                               | `--z-1050`             | 560       |
| toast                                                                                                                             | `--z-1100`             | 600       |
| tooltip                                                                                                                           | `--z-1200`             | 700       |

**Do not move TopBar back to `--z-400`.** `position: sticky` always creates a stacking context (CSS
Position L3), independent of z-index, so anything nested inside TopBar is capped at TopBar's own
root-level tier no matter what z-index it declares locally. With TopBar on `--z-400` (100), the account
popover and DesktopSearchDropdown never actually reached the `--z-800` they declare, and BottomTabBar's
real `--z-600` (300) painted over them wherever the two overlap — md to lg, before BottomTabBar hides.
TopBar shares the sheet-scrim tier deliberately; a tie resolves in the scrim's favor anyway, because the
scrim portals to `#modal-root`, which sits later in the DOM.

**The photo viewer sits below the toast on purpose.** `--z-1050` (560) puts the full-screen photo viewer
above the modal surface tier — so a viewer opened from a modal covers it — but under `--z-1100` (600), so a
confirmation toast ("Photo deleted", "Link copied") stays readable over an open viewer. The DS cannot settle
this for us, because its own two tables disagree: `docs/design/v1/components/extraction.md:431` puts the
photo viewer at 600 and `docs/design/v1/extraction.md:765` puts the toast at 600. Both cannot hold, so the
viewer takes its own tier between them and the toast keeps the higher one. This replaces the old raw `9999`
lightbox exception — there is no longer a tier outside the scale.

One documented exception remains in the source header: page sticky bars stay at raw ≤ 100 whether or not the
route keeps the bottom tab bar (they differ only in how they clear it — `bottom: var(--shell-bottom-inset)`
vs `bottom: 0`, both padding with `--shell-bottom-safe`).

### Reduced motion

`globals.scss` ships a single global reset:

```scss
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    animation-delay: 0s !important;
    transition-delay: 0s !important;
    scroll-behavior: auto !important;
  }
}
```

It is global rather than per-component because eleven stylesheets shipped **infinite** animations with no
guard of their own — the `Button` spinner, `inline-edit`, `avatar-upload`, the message thread page, the
account hero's `swim`, `social-proof-strip`, `recently-sold-ticker`, `edit-wizard`, `hero-banner-upload`,
`role-select` and `typing-indicator`. A per-component guard only protects the components that remember to
write one, and a looping animation is precisely the case a vestibular-sensitive user cannot escape.

`0.01ms` rather than `none`: an animation set to `none` never fires `animationend`, so any component
waiting on that event to unmount or advance would hang. `0.01ms` completes immediately _and_ still fires it.

**Per-component guards are still allowed** — this is a floor, not a ceiling. Write one when the motion
should degrade to something other than "instant"; a later, more specific rule wins over the reset.
`bottom-sheet.module.scss` is the precedent: it sets `transition: none` on the sheet and scrim so the
slide-up is canceled outright rather than merely run at `0.01ms`.

### Interaction states

Every hover, press and state motion goes through `mixins/interaction.scss`
(reached through `@use '@/styles/ds' as *;`). stylelint's `nessi/interaction-states`
(`stylelint/interaction-states.mjs`) fails on `:hover` anywhere else, on `transition: all`, on a
raw easing, on a property name in front of a `--transition-*` composite (the browser drops it) and
on the removed `--transition-basic|smooth|bounce`. The language: **tone, not color** (one step
along the element's own ramp, or a state layer; never a hue switch); **links never change color**;
one property per hover; nothing that moves layout and no scale on hover; 100ms controls, 180ms
surfaces and fields, 300ms photographs, one easing; hover is pointer-only; disabled, busy and
selected/current do not hover; focus is the ring, never a hover look-alike.

| Family                                      | Mixin                                                                  | Hover → pressed                                       |
| ------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------- |
| Filled button                               | `interactive-fill(primary\|accent\|accent-glyph\|danger\|dark\|light)` | `--fill-*-hover` → `--fill-*-pressed` + scale(0.98)   |
| Ghost / outline / icon-only / text button   | `interactive-tint` (`inverse` on green/dark)                           | own ink 8% → 14% (white 10% → 16%)                    |
| Row, menu item, option card, chip, tab pill | `interactive-surface($ground, $not)`                                   | warm ink 6% → 10% mixed into the ground               |
| Raised card that is the whole target        | `interactive-lift`                                                     | `--shadow-100` → `--shadow-200`                       |
| Link, title, "See all"                      | `link-underline(standalone\|prose\|inverse, $from)`                    | underline appears / firms; color fixed                |
| Muted control                               | `ink-step`                                                             | `--text-secondary` → `--text-primary`                 |
| Field                                       | `field-border($not)`                                                   | `--border-field` → `--border-field-hover`; focus wins |
| Photograph in a card or tile                | `media-zoom($trigger, $focus-target)`                                  | scale 1.03 inside the clipped frame, hover and focus  |
| Secondary control                           | `reveal($trigger)`                                                     | shown on hover / focus-within, always on touch        |

Every fill darkens under the pointer and darkens again when pressed, the orange one included
(hover is the accent-500/600 mix at 5.08:1 with its dark label, pressed accent-600 at 4.54:1;
accent-700 would fail at 3.62:1). An outline or ghost never fills with a tinted color: it moves
its ink (and its `currentcolor` border) one step and adds at most the neutral `--state-hover` /
`--state-pressed` layer, or its own-ink `interactive-tint` wash.

Building blocks for anything else: `hover($held, $not)` (gated on `(hover: hover)`, excludes
disabled / aria-disabled / busy, and pressed / current / selected / checked unless `$held: false`),
`hover-from($ancestor)`, `focus-from($ancestor, $descendant)`, `pressed($scale, $not)` (scale
skipped under reduced motion; pass `null` for an element positioned with `transform`),
`motion(control|surface|media, $also)`, `focus-ring(light|dark|inset)`, `disabled-state`
(`--opacity-disabled`, 0.38). A selected class goes in `$not` so it absorbs hover. Departures from
the DS are recorded in `docs/design/v1/components/exceptions.md`, ruling 11.

### Shell insets

Defined in `globals.scss`; the app shell toggles them through body classes (`hasBottomBar`, `hasTopBar`, `hasTopBarDesktop`). `--shell-bottom-inset` and `--shell-top-inset` are `0px` in server HTML and on opt-out routes; `--shell-bottom-safe` is not — its `:root` default is `env(safe-area-inset-bottom, 0px)`, which resolves to a nonzero value on notched devices by design.

- `--shell-bottom-inset` — how far a fixed element must sit above the viewport bottom to clear the floating tab bar.
- `--shell-bottom-safe` — the safe-area padding a bottom-anchored element adds itself (`env(safe-area-inset-bottom)` when there is no pill, `0px` under it).
- `--shell-top-inset` — the sticky TopBar's height for top-anchored content (route-aware; the TopBar itself never reads it).
- `--shell-pill-clearance` — internal helper: pill height + 16px offset + 12px breathing room; consumers use `--shell-bottom-inset`.

Rules: in-flow content that must clear the pill uses `padding-bottom: var(--shell-bottom-inset)`; fixed/sticky bottom elements use `bottom: var(--shell-bottom-inset); padding-bottom: calc(<own padding> + var(--shell-bottom-safe))`; anything offset from the top uses `--shell-top-inset`. Before merging, run `grep -rlE 'position: (sticky|fixed)' src --include='*.scss' | xargs grep -lnE '^\s*bottom: 0'` and make sure every hit pads with `--shell-bottom-safe`. Measured shells read `#shell-bottom-probe.offsetHeight` through `useAvailableHeight`.

### Micro-label

`@include micro-label` (`mixins/typography.scss`) is the one small uppercase label: a block's eyebrow ("Ship to", "Your money") or a fact set as a label, a date, a count, a condition, a time window ("Step 01", "3 days", "Within 24 hours"). The design system's eyebrow: DM Sans semibold, 11px, uppercase, tracked at `--letter-spacing-400` (it was monospace until 2026-12-03; the DS names no mono face, so `--font-family-mono` is only for a literal a person must copy, never a label). It sets no color, so it inherits the ink of whatever ground it sits on; set `color` at the call site to quiet it. Not for headings, buttons or running text. First used on `/buying`. Its sibling `chip-label` is the same letterform at line-height 1 for the text inside a filled chip (status pill, condition badge, "Sold" mark). These two are the only uppercase in the app: stylelint's `declaration-property-value-disallowed-list` rejects `text-transform: uppercase` outside `mixins/typography.scss`.

## File Organization

- `tokens.scss` — the master token library (see [Architecture](#architecture-one-token-library-one-entry-no-literals)). Emitted once, by `globals.scss`.
- `ds.scss` — the single entry every stylesheet `@use`s; forwards all mixins.
- `globals.scss` — normalize, tokens, base elements, global keyframes, `.sr-only` (`@include visually-hidden`), the shell inset rules and the utilities. Imported once in the root layout. (The skip link is not global — `AppShell` owns it as a module class.)
- `mixins/` — every recurring treatment; each file lists its signatures at the top. `breakpoints.scss` holds the breakpoint map (a custom property cannot be read in a media query) and the only way to write a media query; `interaction.scss` is the only file allowed to write `:hover`; `typography.scss` is the only file allowed `text-transform: uppercase`.
- `utilities/` — global styles for forms, tables, bare headings (decision V9: a bare `h1`–`h6` takes the DS treatment for its level) and third-party overrides (Swiper). Under the same lint as modules.

Component styles live alongside their components as `*.module.scss` files, not in this directory.
