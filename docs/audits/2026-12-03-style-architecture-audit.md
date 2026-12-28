# Style architecture audit and refactor plan (2026-12-03)

The owner's request: _"Look for other per-component styles. Refactor them into reusable global
elements across components. Let's cut down on code bloat and increase our styling consistency. Make
sure we are using a clear design system architecture with clear, reusable design tokens. I don't
want hard-coded values anywhere. They should all be pulled from a master library of design tokens in
a main styling scss file."_

This is an audit and a plan. Nothing under `src/` was changed. Everything below was measured by a
static script, not by eye:

- Script: `audit-captures/styles/analyze.mjs` (git-ignored; run from the repo root with
  `node audit-captures/styles/analyze.mjs`, about 1.5 seconds, parses every `.scss` under `src/`
  with `postcss-scss` and scans every `.tsx`).
- Machine-readable output, same folder: `tokens.json` (every custom property, its definitions,
  usage count and consumers), `hardcoded-values.json` (every literal, classified, with file, line,
  selector and property), `duplication.json` (exact and loose clusters, pattern hits, keyframes),
  `dead-classes.json`, `summary.json`.

**Scope boundary.** The `interaction-system` agent is rewriting hover, active, focus and transition
rules in nearly every stylesheet right now (`docs/audits/2026-12-03-hover-interaction-audit.md`), and
it has already added tokens to `colors.scss` and `animations.scss` and created
`mixins/interaction.scss`. Every finding here **excludes** declarations inside `:hover`, `:active`,
`:focus*`, `[aria-pressed]` rules or inside `hover()` / `pressed()` / `interactive-*` / `motion()`
includes (411 literals excluded that way), and counts durations and easings without classifying them
(29). The plan is written to run **after** that work lands; Part D names the exact hand-off points.

---

## Summary

| Measure                                                          | Today                                                                                |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| SCSS files under `src/`                                          | 282 (273 component/page modules, 9 non-module)                                       |
| SCSS lines                                                       | 31,994 (24,422 code, 2,526 comment, 4,713 blank)                                     |
| Of which the `/dev/components` showcase                          | 1,017                                                                                |
| Global custom properties (tokens)                                | **249**, in 8 files under `src/styles/variables/` + 4 shell insets in `globals.scss` |
| Component-local custom properties                                | 20, in 10 modules (all legitimately component-scoped)                                |
| SCSS variables                                                   | 1 design value (`$breakpoints` map); the rest are mixin internals                    |
| Hard-coded design literals (actionable, product code)            | **1,075** in 213 files (+45 in the showcase)                                         |
| ...with an exact token today                                     | 350 (113 of them are `44px` = `--min-touch-target`)                                  |
| ...mechanical once Wave 0 adds the proposed tokens               | about 950                                                                            |
| ...near a token (needs a merge decision or a new token)          | 97                                                                                   |
| Raw colors                                                       | **0** outside the two sanctioned exceptions (the lint already guarantees this)       |
| Raw breakpoint media queries                                     | **0** outside the `breakpoint` mixin                                                 |
| Raw-palette `var(--color-*)` reads in modules                    | 2,121, versus 430 reads of semantic color tokens                                     |
| Exact duplicate rule clusters (4+ shared declarations, 3+ files) | 1,223 overlapping clusters, reducible to about 20 shared things                      |
| Dead classes (high confidence)                                   | 23 in 10 modules                                                                     |
| Estimated SCSS removable by Part D                               | about 2,700 lines (8.5% of all SCSS, 11% of code lines)                              |

**Verdict in three lines.**

1. The **primitive tier is strong and nearly complete**: colors, spacing, type, radius, shadows,
   z-index and motion are all ramps, colors, weights and durations are lint-enforced, and spacing
   and font sizes are effectively 100% tokenized already.
2. The **semantic tier exists but is bypassed**: components read the raw palette 2,121 times and
   the semantic aliases 430 times (`color: var(--color-neutral-700)` 420 times against
   `var(--text-secondary)` 13 times), and whole families have no semantic token at all (borders,
   border widths, opacity, icon and avatar sizes, card radius).
3. There is **no single entry point and no component tier**: tokens are split across eight files
   and reached through `globals.scss`; mixins are reached through six separate `@use` paths (18 of
   them relative `../../../../` paths); every "component" pattern (card shell, icon button, list
   reset, empty state) is re-typed per file instead of being a mixin or a primitive.

---

## Status as of 2026-12-03

This audit has no finding IDs; its work is the waves in Part D, so the table lists those plus the
"noticed outside the brief" items. Waves 0 to 7 are complete: Waves 0 and 1 in `480a2849`, Waves 2 to
7 in `31b1d228`. Measured results from the commit messages: hard-coded values outside the allowlist
1,080 to 0; raw palette color reads 2,083 to 0 (the audit table counted 2,121 earlier); SCSS lines
31,706 to 28,822; 494 tokens in one file (`src/styles/tokens.scss`, entered through
`src/styles/ds.scss`); the lint baseline file is deleted, so stylelint now refuses any literal, raw
palette color or stray import in every stylesheet and checks unused tokens, dead classes and an SCSS
size budget. Net: 7 rows fixed in code, 0 verified in a browser, 1 unclear, 2 open.

**Not yet seen in a browser.** The plan's D6 check (a computed-style diff and a pixel diff per wave,
against a production build) was never run. Unit tests, typecheck, lint and the build ran; whether any
page changed appearance beyond the approved D3 consolidations is unknown. This is the largest
unverified change on the branch. The handoff contract is
`docs/audits/2026-12-03-style-refactor-handoff.md`; the living rules are in `src/styles/CLAUDE.md`.

| Item                                                                                                                                                                         | Status                                                                       | Commit(s)          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------ |
| Wave 0: foundation (`tokens.scss`, `ds.scss`, mixins, D2 tokens, aliases)                                                                                                    | Fixed in code, not yet seen in browser                                       | 480a2849           |
| Wave 1: shared primitives (`src/components/**`, Button as link, Avatar sizes, EmptyState density, Spinner)                                                                   | Fixed in code, not yet seen in browser                                       | 480a2849           |
| Waves 2-6: listings, page bodies, members/shops/shell, messaging/orders/checkout/cart/dashboard, everything else (205 stylesheets)                                           | Fixed in code, not yet seen in browser                                       | 31b1d228           |
| Wave 7: guards on for every stylesheet, baseline and `pendingTokens` deleted, deprecated aliases removed                                                                     | Fixed in code, not yet seen in browser                                       | 31b1d228           |
| D3 approved consolidations (hairline sand borders, 10px card corners, one error red, secondary text for failing grays, merged line-heights, `ch` measures, heading defaults) | Fixed in code, not yet seen in browser (these change how things look)        | 480a2849           |
| D5 guards: extended `no-raw-design-values`, `semantic-colors-only`, `ds-entry-only`, `check-unused-tokens`, `check-dead-classes`, `scss-budget`                              | Fixed in code (run by `pnpm lint:styles` and `pnpm lint:css-keys`)           | 480a2849, 31b1d228 |
| D6 verification: computed-style diff and pixel diff per wave, in a browser against a production build                                                                        | Open: not run                                                                | none               |
| Noticed outside the brief: 14 `neutral-600` text colors failing contrast on sand                                                                                             | Fixed in code, not yet seen in browser                                       | 54614ff1, 480a2849 |
| Noticed outside the brief: `checkout-complete` and `checkout-button` import the Button CSS module                                                                            | Unclear from history (Button as link was added, consumers not checked)       | 480a2849, 31b1d228 |
| Noticed outside the brief: root `CLAUDE.md` token count (198) and `placement.md` ("eight hand-rolled dividers") are stale                                                    | Open (root `CLAUDE.md` still says 198; there are now 494 tokens in one file) | none               |

## Part A: token architecture as it is

### A1. Inventory

Every custom property defined under `src/`, by category. "Uses" counts `var(--x)` reads plus
`'--x'` string keys in TSX.

| Category                         | Tokens | Reads | Defined in                                 | Notes                                                                                                                                                                         |
| -------------------------------- | -----: | ----: | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Color, raw palette               |     62 | 2,301 | `variables/colors.scss`                    | 5 brand ramps x 9 steps (primary, accent, surface, destructive, neutral), 4 status ramps x 4, `--color-white`                                                                 |
| Color, semantic                  |     41 |   430 | `variables/colors.scss`                    | `--text-*` (3), `--surface-*` (6), `--scrim*` (2), plus 30 interaction tokens added 2026-12-03 (`--state-*`, `--tint-*`, `--fill-*`, `--border-field*`, `--link-underline-*`) |
| Opacity                          |      1 |     3 | `variables/colors.scss`                    | `--opacity-disabled` only                                                                                                                                                     |
| Spacing                          |     17 | 2,363 | `variables/spacing.scss`                   | `--spacing-50…1200` (14 steps incl. `650`), `--spacing-page-sm/md/lg`                                                                                                         |
| Radius                           |      9 |   486 | `variables/radius.scss`                    | `--radius-100…800`, `--radius-circle`                                                                                                                                         |
| Shadow / elevation / focus       |     12 |   158 | `variables/shadows.scss`                   | `--shadow-100…500`, `--shadow-sell`, 4 focus shadows, `--focus-ring-offset`, `--focus-ring-width` (new)                                                                       |
| Type: family                     |      3 |    77 | `variables/typography.scss`                | sans, serif, mono                                                                                                                                                             |
| Type: size                       |     17 |   920 | `variables/typography.scss`                | `--font-size-100…1600` + `750`; `1200`–`1500` grow at `md`                                                                                                                    |
| Type: weight                     |      5 |   383 | `variables/typography.scss`                | 300–700                                                                                                                                                                       |
| Type: line height                |      5 |   178 | `variables/typography.scss`                | 1.2 / 1.3 / 1.45 / 1.6 / 1.8                                                                                                                                                  |
| Type: tracking                   |      5 |    16 | `variables/typography.scss`                | -0.02em … 0.08em                                                                                                                                                              |
| Z-index                          |     13 |    26 | `variables/z-index.scss`                   | tier ramp `--z-100…1200` + `1050`                                                                                                                                             |
| Motion                           |     25 |   427 | `variables/animations.scss`                | durations, easings, `--motion-*`, `--ease-*`, `--transition-*`, `--scale-*`, `--blur-glass` (in flux)                                                                         |
| Size: chrome and control heights |     11 |   184 | `variables/heights.scss`                   | nav, buttons, inputs, purchase bar, `--min-touch-target`; `--height-nav-top` grows at `lg`                                                                                    |
| Size: layout measures (widths)   |     12 |    35 | `variables/heights.scss`                   | `--width-sidebar-rail … --width-page-max`                                                                                                                                     |
| Size: icons and indicators       |      7 |    55 | `variables/heights.scss`                   | `--size-fab`, `--size-icon-sm/md/lg` (16/22/24), dots, grabber                                                                                                                |
| Shell insets (runtime)           |      4 |    49 | `globals.scss`                             | toggled by body classes; correct as runtime values, not design tokens                                                                                                         |
| Breakpoints                      |      5 |   346 | `mixins/breakpoints.scss` (`$breakpoints`) | SCSS map, consumed only through `@include breakpoint()`                                                                                                                       |
| Component-local                  |     20 |    32 | 10 modules                                 | see A5                                                                                                                                                                        |

There is **no token at all** for: border widths, border colors (outside the field border), opacity
other than disabled, line-height 1, avatar sizes, thumbnail sizes, reading measures in `ch`, card
radius, local stacking (`z-index: 2`), backdrop blur other than the glass bar, and text shadows on
photos.

The root `CLAUDE.md` still says "198 custom properties"; the real count is 249 global plus 20 local.

### A2. Layering (raw to semantic)

```
colors.scss    --color-neutral-700 (#524f4a) ──► --text-secondary ──► 13 reads
                                     └────────────────────────────────► 420 direct reads as text
               --color-surface-200 ──► --surface-raised ──► 135 reads   (adopted)
               --color-neutral-200 ──► (nothing)        ──► 91 direct reads as a border
```

Surfaces and scrims went through the semantic tier and stuck. Text inks, borders, brand-as-text,
status fills and every non-color family did not. By property role, the raw palette is read as:

| Role (property)  | Raw reads | Most common                                                                                                                   | Semantic token that exists                         |
| ---------------- | --------: | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Text `color`     |    ~1,000 | neutral-700 (420), neutral-900 (241), primary-500 (97), error-500 (39), neutral-800 (38), error-700 (31)                      | `--text-primary/secondary/accent` (3, barely used) |
| Border / outline |      ~550 | primary-500 as focus outline (181, interaction-owned), neutral-200 (91), neutral-300 (38), surface-500 (29), neutral-400 (23) | `--border-field` (field only)                      |
| Background       |      ~200 | primary-500 (47), neutral-200 (15), primary-100 (14), error-100 (11), warning-100 (9)                                         | `--fill-*` (interaction, just added)               |

Text in `--color-neutral-600` on sand appears 14 times, and `--color-neutral-400`/`500` 22 times;
`src/styles/CLAUDE.md` says neutral-600 fails 4.5:1 on every sand surface (accessibility audit
A-S6). Those are contrast bugs as well as tier bypasses.

### A3. Naming scheme

- Primitives: `--{category}-{role}-{step}` with numeric steps (`--color-accent-800`,
  `--spacing-400`, `--font-size-600`). Consistent and good; it is what the DS spec mandates
  (`docs/design/v1/spec.md:12`).
- Semantic: `--text-*`, `--surface-*`, `--scrim*`, `--fill-*`, `--state-*`, `--tint-*`,
  `--border-field*`. **This contradicts the DS spec's own rule** ("no semantic aliases (no
  `--z-modal`)", `spec.md:14`), which predates the surfaces and is now ignored. The spec should be
  amended to allow semantic aliases in a named tier and forbid them in the primitive tier.
- Sizes mix three conventions: `--height-btn-md` (role-first), `--size-icon-sm` (t-shirt), and
  `--width-modal` (role). Icon sizes jump `sm 16 → md 22 → lg 24` with nothing for 14, 18 or 20,
  which is why 18px is hard-coded 24 times.
- Z-index tokens are numeric steps whose values are not proportional (`--z-700` = 400,
  `--z-1050` = 560) and are documented by a 40-line comment; a tier name in the semantic layer
  would carry that meaning in the name.

### A4. Duplicates and near-duplicates

Same resolved value, same category:

| Tokens                                                             | Value      | Verdict                                                                                                               |
| ------------------------------------------------------------------ | ---------- | --------------------------------------------------------------------------------------------------------------------- |
| `--color-info-100/200/500/700` = `--color-primary-100/200/500/700` | 4 hexes    | Info is defined as raw hex copies of primary. Make it a semantic alias (`var(--color-primary-*)`), not a second ramp. |
| `--spacing-page-sm/md/lg` = `--spacing-400/600/800`                | 16/24/40px | Semantic roles written as raw px. Define as `var(--spacing-*)`.                                                       |
| `--width-modal` = `--width-panel`                                  | 480px      | Two roles that happen to match; keep both, make `--width-panel: var(--width-modal)` only if the DS ties them.         |
| `--height-btn-md` = `--min-touch-target`                           | 44px       | Different roles. Keep both.                                                                                           |
| `--height-filter-strip` = `--height-input-sm`                      | 40px       | Both **unused**. Delete or adopt (see A6).                                                                            |
| `--focus-ring-width` = `--focus-ring-offset`                       | 2px        | New, interaction-owned. Fine.                                                                                         |
| `--font-size-1100` = `--font-size-1200` (below `md`)               | 24px       | Not a duplicate: `1200` grows to 28px at `md`.                                                                        |
| `--duration-*` / `--motion-*`, `--easing-*` / `--ease-*`           | —          | Intentional primitive/semantic pairs (interaction system).                                                            |
| `--fill-light*`, `--fill-dark*`, `--fill-primary` vs surfaces/text | —          | Intentional semantic aliases of the same primitive.                                                                   |

Near-duplicates in the ramps themselves: none worth merging. The ramps are clean.

### A5. Tokens defined outside `src/styles/variables/`

All 20 are component-scoped and correct as the **component tier** of a three-tier model; none is
secretly global. They are the pattern to copy:
`--banner-fill/edge/ink` (inline-banner), `--condition-badge-bg/text/border` (condition-badge),
`--app-link-focus-*` (app-link), `--tab-icon-size/gap/dot-top` (tab-bar-item),
`--condition-track-*` (condition-track), `--meta-gutter` (meta-line), `--reveal-index`,
`--toast-banner-clearance`, `--popover-shift`, `--footer-cta-display`, `--top-bar-height`.

One outlier: `--top-bar-height` (`top-bar.module.scss:18`) recomputes
`calc(var(--height-nav-top) + env(safe-area-inset-top))`, which is exactly `--shell-top-inset`'s
`hasTopBar` value. Leave it (TopBar must not read the inset, per `globals.scss`), but say so at the
declaration.

Also: `app/(frontend)/dev/components/components.module.scss` `@use`s five variables files, which
re-emits their entire `:root` blocks into that route's CSS chunk. Harmless at runtime, but it is a
second copy of every token.

### A6. Unused tokens (zero reads anywhere in `src/`)

| Token                                                                                                                              | Verdict                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `--color-primary-900`, `--color-destructive-800`, `--color-destructive-900`                                                        | Primitive ramp completeness. Keep (primitives are exempt from the unused check).                                           |
| `--height-purchase-bar` (80px)                                                                                                     | **Unused while `80px` is hard-coded 20 times.** Adopt where it means the purchase bar; the others are thumbnails (see D2). |
| `--width-sidebar-rail` (64px)                                                                                                      | Unused while `64px` is hard-coded 17 times. Adopt where it is the rail.                                                    |
| `--height-filter-strip`, `--height-input-sm` (40px)                                                                                | Unused. Delete unless SP2's filter strip lands.                                                                            |
| `--width-sheet` (640px)                                                                                                            | Unused. Delete.                                                                                                            |
| `--letter-spacing-500` (0.08em)                                                                                                    | Unused. Delete or keep as ramp end.                                                                                        |
| `--z-100` (0)                                                                                                                      | Unused; `z-index: 0` is a literal everywhere. Delete.                                                                      |
| `--ease-exit`, `--scale-press-photo`, `--transition-bounce`, `--state-hover`, `--state-pressed`, `--scrim-hover`, `--border-field` | Interaction-system tokens, in flux. Re-check after that work lands.                                                        |

### A7. What the design system names that has no token

| DS statement (`docs/design/v1/…`)                                                                  | Token today              | Proposed                                                |
| -------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------- |
| `--c-border: var(--color-sand-500)` (`extraction.md:595`)                                          | none                     | `--border-default: var(--color-surface-500)`            |
| Cards: 10px radius, 1px border, 16px padding (`extraction.md:727`, `components/extraction.md:167`) | none (radius-400 exists) | `--radius-card`, `--card-padding`, `surface-card` mixin |
| Input/field border 1.5px (`exceptions.md`, registered)                                             | none                     | `--border-width-field: 1.5px`                           |
| Shop avatar ring 2px orange (`extraction.md:730`)                                                  | none                     | `--border-width-strong: 2px`                            |
| Sold / locked at 60% opacity (`components/extraction.md:83,340`)                                   | none                     | `--opacity-muted: 0.6`                                  |
| Loading at 0.7 (`extraction.md:218`); dim rows to 0.7 at most (`src/styles/CLAUDE.md`)             | none                     | `--opacity-dim: 0.7`                                    |
| Empty state: description max 280px, 48px icon at 50% (`components/extraction.md:453`)              | `--font-size-1600` only  | `--width-measure-narrow: 280px`, `--opacity-faint: 0.5` |
| Tooltip: max-width 220px, padding 6px 10px, 5px arrow (`components/extraction.md:110`)             | none                     | component tokens in `tooltip.module.scss`               |
| Avatar sizes 24/32/40/48 (`controls/avatar/index.tsx:24`)                                          | TSX constants only       | `--size-avatar-xs…lg` (+ `xl` 64, profile 112/144)      |
| Watch icon 30px frosted circle (`components/extraction.md:158`)                                    | none                     | superseded by the 44px tap-target ruling; no token      |
| Skeleton shimmer gradient D9CCBA → E8DCC8 (`components/extraction.md:446`)                         | partial                  | owned by `skeleton.module.scss`; no change              |

### A8. The single entry point

Today there are two entry points and neither is a "master library":

- **Tokens** reach the page through `src/styles/globals.scss`, which `@use`s eight
  `variables/*.scss` files and is imported once by `app/(frontend)/layout.tsx` and
  `root-document.tsx`. A developer looking for "the" token file has eight.
- **Mixins** are not reachable from one place at all. Modules write
  `@use '@/styles/mixins/breakpoints' as *;` (174), `.../typography` (116), `.../layout` (15),
  `.../interaction` (14), `.../touch-target` (5), and 18 use relative
  `../../../../styles/mixins/breakpoints` paths.

What it should be (detailed in D1): **one master token file, `src/styles/tokens.scss`**, holding
every design value in the codebase in three labeled tiers, and **one module entry,
`src/styles/ds.scss`**, that forwards every mixin so each module starts with a single
`@use '@/styles/ds' as *;`. `globals.scss` stays the once-per-app stylesheet that emits the tokens,
the reset and the global utilities.

---

## Part B: hard-coded values

### B1. Method and allowlist

Every declaration in every `.scss` under `src/` except `src/styles/variables/` was parsed. A value is
a **literal** when, after removing `var(…)`, `env(…)`, `url(…)`, strings and color functions, it
still contains a number with a design unit. Each literal is classified as:

- **exact**: a token with that exact resolved value exists (named in the JSON);
- **near**: a token within the tolerance exists (spacing/size/radius ±2px, font-size ±1px,
  line-height ±0.06, tracking ±0.011em, opacity ±0.06), with the delta;
- **new**: no token; grouped by value with a proposed token in D2;
- **legitimate**: on the allowlist below, not counted.

**The allowlist (explicit; Wave 7 encodes it in the lint rule):**

| Literal                                                                                            | Why it is not a design value                                                             |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `0` in any unit, `none`, `auto`, `inherit`, `currentcolor`, `transparent`                          | Absence, not a choice. (1,177 zeros skipped.)                                            |
| `100%`, and `50%` in positioning/transform centering                                               | Geometry. (347 skipped.) `border-radius: 50%` is **not** allowed: use `--radius-circle`. |
| `100vh/vw/dvh/svh`                                                                                 | Full viewport. (16 skipped.)                                                             |
| Unitless `flex` grow/shrink factors, `order`                                                       | Ratios. (132 skipped.)                                                                   |
| Grid line numbers, `fr` fractions, `repeat()` counts, `minmax(0, 1fr)`                             | Grid structure.                                                                          |
| `aspect-ratio` values                                                                              | Photo shapes (`1 / 1`, `16 / 9`, `4 / 3`) are content geometry.                          |
| `transform` scale/rotate factors and `%` translations                                              | Geometry; the scale _steps_ the DS names are tokens (`--scale-*`).                       |
| `env(safe-area-inset-*, 0px)`                                                                      | Browser API.                                                                             |
| `calc()` / `min()` / `max()` whose operands are tokens plus integer multipliers (`2`, `-1`, `0.5`) | Derived from tokens.                                                                     |
| `z-index: -1 / 0 / 1` inside a component that sets `isolation: isolate`                            | Local stacking, not a tier.                                                              |
| `1px` / `-1px` / `inset(50%)` inside the `visually-hidden` mixin only                              | The accessibility idiom.                                                                 |
| `@keyframes` percentages                                                                           | Timeline positions.                                                                      |
| `0.01ms` in the global reduced-motion reset                                                        | Sanctioned in `src/styles/CLAUDE.md`.                                                    |
| Translucent pure black/white films over photos, `color-mix(… , transparent)` tints                 | Sanctioned, `exceptions.md` ruling 6 (already in the lint).                              |

Everything else is a literal: **including `1px` hairlines**, because the owner asked for no
hard-coded values and the DS names three border widths (1px, 1.5px, 2px). They get tokens.

### B2. Totals by category (product code, interaction states excluded)

| Category                                   |     Total |                                    Exact |   Near |     New | Other                                                              |
| ------------------------------------------ | --------: | ---------------------------------------: | -----: | ------: | ------------------------------------------------------------------ |
| Size (width/height/min/max/flex-basis)     |       493 |                                      288 |     45 |     115 | 45 relative (`ch`, `em`, `vh`)                                     |
| Border width / outline (resting)           |       305 |                                        0 |      0 |     305 | —                                                                  |
| Line height                                |        60 |                                       14 |     33 |       2 | 11 × `1`                                                           |
| Spacing                                    |        58 |                                       20 |     13 |      25 | —                                                                  |
| Opacity                                    |        36 |                                        1 |      4 |      31 | (56 × `0`/`1` allowed)                                             |
| Z-index                                    |        35 |                                       15 |      0 |      20 | (18 × `0`/`±1` allowed)                                            |
| Shadow (inline `box-shadow`/`text-shadow`) |        31 |                                        0 |      0 |      31 | —                                                                  |
| Other lengths (underline offset/thickness) |        15 |                                        0 |      0 |      15 | —                                                                  |
| Font weight                                |         9 |                                        9 |      0 |       0 | all in `utilities/typography.scss` (the lint only checks modules)  |
| Transform distances                        |         8 |                                        0 |      0 |       8 | toggle knob travel, slide-ins                                      |
| Grid track                                 |         5 |                                        1 |      0 |       2 | 2 relative                                                         |
| Line-clamp counts                          |         5 |                                        — |      — |       — | → `line-clamp($n)` mixin                                           |
| Backdrop blur                              |         2 |                                        0 |      0 |       2 | —                                                                  |
| Letter spacing / font size / radius        |         4 |                                        3 |      1 |       0 | —                                                                  |
| Feature media queries                      |         7 |                                        — |      — |       — | `(hover: …)` ×5 interaction-owned; `(forced-colors)` ×1 legitimate |
| **Total**                                  | **1,075** |                                  **350** | **97** | **556** | **72**                                                             |
| Motion (count only, interaction-owned)     |        29 |                                          |        |         |                                                                    |
| Colors                                     |         0 | — all 53 hits are sanctioned photo films |        |         |                                                                    |
| Raw breakpoint media queries               |         0 |                  — only the mixin itself |        |         |                                                                    |

**Mechanical:** 350 today (113 × `44px` → `--min-touch-target`; `16/22/24px` icons; `20px`,
`32px` and the like only where a **size** token matches, which is 242 of the 288 size hits; the other
46 match only a spacing step and need a size token rather than a borrowed spacing name). After
Wave 0 adds the D2 tokens, about **950** are mechanical. About **75** need a decision (D3), and about
**50** are component geometry (checkbox ticks, tooltip arrows, toggle knob travel) that becomes
component-tier tokens in the component's own module.

### B3. Most common literal values

| Count | Literal                                                  | Where it lives                                                              | Classification                                                                |
| ----: | -------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
|   223 | `border: 1px solid …`                                    | everywhere                                                                  | new → `--border-width-hairline`                                               |
|   113 | `44px` (`min-height`, `width`, `height`, `min-width`)    | 70+ files                                                                   | exact → `--min-touch-target`                                                  |
|    37 | `border: 2px solid …`                                    | selected cards, avatar rings, radios                                        | new → `--border-width-strong`                                                 |
|    31 | `1px` as `width`/`height` (rules, dividers)              | dividers, timelines, sr-only copies                                         | new → `--border-width-hairline` or `visually-hidden`                          |
|    26 | `line-height: 1.5`                                       | inline-edit, cart-summary, checkout-flow, review-step, flag-bottom-sheet, … | near `--line-height-300` (1.45), Δ +0.05 → decision V1                        |
|    24 | `18px` (`width`/`height`)                                | loading, toggle, cart-item-card, quick-action-card, the four filters        | near `--size-icon-sm` (16) → new `--size-icon-300`                            |
|    22 | `border: 1.5px solid …`                                  | input, select, text-area, settings-row, toggle                              | new → `--border-width-field`                                                  |
|    20 | `80px`                                                   | blocked-members, following, cart-item-card, loading, components             | exact value, but only 2 are the purchase bar → `--size-thumb-lg` for the rest |
|    18 | `20px` (sizes)                                           | listings-dashboard, image-cropper, settings-row, quick-action-card          | value = `--spacing-500` (wrong family) → `--size-icon-400`                    |
|    17 | `64px`                                                   | thread-page, sales-page, checkout-complete, review-step                     | `--width-sidebar-rail` only where it is the rail; else `--size-thumb-md`      |
|    17 | `16px` (sizes)                                           | loading, inline-edit, stepper, cart-item-card                               | exact `--size-icon-sm`                                                        |
|    14 | `opacity: 0.6`                                           | avatar-upload, inline-edit, skeleton, block-member-button, follow-button    | new → `--opacity-muted`                                                       |
|    13 | `1px` offsets (`gap`, `top`, `margin`)                   | thread-page, category-filter, condition-badge, fee-calculator               | new → `--border-width-hairline` (optical nudge)                               |
|    12 | `opacity: 0.5`                                           | notifications-page, inline-edit, toggle, error-state, empty-state           | new → `--opacity-faint`                                                       |
|    12 | `14px` (sizes)                                           | stepper, kpi-stat-tile, filter-chip, offer-bubble, order-timeline           | near `--spacing-300` → new `--size-icon-100`                                  |
|    12 | `text-underline-offset: 2px` (+3px ×2, thickness 2px ×2) | thread-page, shop-page, registration-form, checkout-complete                | new → `--underline-offset-*` (coordinate with `--link-underline-*`)           |
|    11 | `280px` (`max-width`)                                    | error-state, empty-state, checkout-flow, condition-badge, thread-page       | new → `--width-measure-narrow` (the DS empty-state measure)                   |
|    11 | `line-height: 1`                                         | chips, counts, glyph boxes                                                  | new → `--line-height-none`                                                    |
|    11 | `margin: -1px`                                           | the copied sr-only blocks                                                   | → `visually-hidden` mixin                                                     |
|    10 | `z-index: 2`                                             | input, shop-highlight, category-tile, listing-card, photo-manager           | new → `--z-local-2`                                                           |
|    10 | `line-height: 1.3`                                       | thread-page, flag-bottom-sheet, the filters, filter-chip                    | exact `--line-height-200`                                                     |
|     8 | `z-index: 10`                                            | thread-page, create-wizard, edit-wizard, collapsible-header, compose-bar    | exact value `--z-200`, but these are page sticky bars → `--z-sticky` (see D2) |
|     7 | `line-height: 1.4`                                       | pricing-step, notifications, seller-settings, step-intent, step-seller-type | near `--line-height-300`, Δ -0.05 → decision V1                               |

The complete list (1,075 rows with file, line, selector, property, literal, class and suggested
token) is `audit-captures/styles/hardcoded-values.json`; `summary.json → newValueGroups` groups it by
value.

### B4. Top 30 files by actionable literal count

| #   | File                                                                                            | Literals |
| --- | ----------------------------------------------------------------------------------------------- | -------: |
| 1   | `app/(frontend)/dev/components/components.module.scss` (showcase)                               |       39 |
| 2   | `app/(frontend)/dashboard/messages/[thread_id]/thread-page.module.scss`                         |       26 |
| 3   | `features/cart/components/cart-item-card/cart-item-card.module.scss`                            |       19 |
| 4   | `features/listings/components/condition-badge/condition-badge.module.scss`                      |       19 |
| 5   | `features/listings/components/create-wizard/create-wizard.module.scss`                          |       19 |
| 6   | `features/listings/components/photo-manager/photo-manager.module.scss`                          |       18 |
| 7   | `components/controls/inline-edit/inline-edit.module.scss`                                       |       17 |
| 8   | `features/flags/components/flag-bottom-sheet/flag-bottom-sheet.module.scss`                     |       17 |
| 9   | `features/messaging/components/compose-bar/compose-bar.module.scss`                             |       16 |
| 10  | `components/controls/avatar-upload/avatar-upload.module.scss`                                   |       15 |
| 11  | `features/listings/components/edit-wizard/edit-wizard.module.scss`                              |       15 |
| 12  | `features/shops/components/shop-settings/shop-members-section/shop-members-section.module.scss` |       15 |
| 13  | `features/listings/components/category-filter/category-filter.module.scss`                      |       14 |
| 14  | `features/listings/components/condition-filter/condition-filter.module.scss`                    |       14 |
| 15  | `features/listings/components/listing-type-filter/listing-type-filter.module.scss`              |       14 |
| 16  | `features/listings/components/species-filter/species-filter.module.scss`                        |       14 |
| 17  | `components/controls/quantity-stepper/quantity-stepper.module.scss`                             |       13 |
| 18  | `components/controls/tooltip/tooltip.module.scss`                                               |       13 |
| 19  | `app/(frontend)/cart/cart-page.module.scss`                                                     |       12 |
| 20  | `features/checkout/components/review-step/review-step.module.scss`                              |       12 |
| 21  | `features/listings/components/condition-selector/condition-selector.module.scss`                |       12 |
| 22  | `features/listings/components/create-wizard/steps/shipping-step.module.scss`                    |       12 |
| 23  | `features/listings/components/photo-gallery/photo-gallery.module.scss`                          |       12 |
| 24  | `app/(frontend)/listing/[id]/listing-detail.module.scss`                                        |       11 |
| 25  | `app/(frontend)/sell/sell-page.module.scss`                                                     |       11 |
| 26  | `components/controls/toggle/toggle.module.scss`                                                 |       11 |
| 27  | `features/listings/components/create-wizard/steps/pricing-step.module.scss`                     |       11 |
| 28  | `features/members/components/seller-onboarding-modal/seller-onboarding-modal.module.scss`       |       11 |
| 29  | `features/messaging/components/collapsible-header/collapsible-header.module.scss`               |       11 |
| 30  | `features/messaging/components/offer-bubble/offer-bubble.module.scss`                           |       11 |

All paths are under `src/`. The long tail is flat: 213 files have at least one literal.

### B5. Non-module stylesheets the lint does not see

`stylelint/no-raw-design-values.mjs:520` returns early for anything that is not `*.module.scss`, so
`src/styles/utilities/*.scss` is unguarded. Consequences found:

- `utilities/typography.scss` sets `font-weight: 700/500/400` as literals on `h1`–`h6` and `p`
  (9 hits), and sizes every bare heading globally. Those element defaults compete with the
  `page-title` / `section-title` mixins (a bare `<h2>` renders 28px bold, the DS `section-title` is
  20px medium).
- `utilities/tables.scss:39` `border-radius: 4px` (exact `--radius-100`), `min-height: 18px`.
- `utilities/swiper.scss` `opacity: 0.35` ×2 (near `--opacity-disabled`).

### B6. TSX literals

| Kind                                    | Count | Where                                                                                                     | Fix                                                                                                                               |
| --------------------------------------- | ----: | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------- |
| `Skeleton height={96}` etc.             |   ~50 | cart-page (10), payouts, orders-page, shop settings/create, checkout steps, route-loading, payout-history | Let `Skeleton` accept a token name (`height="row"`) or `'var(--size-…)'`; the numbers mirror real row heights and drift from them |
| `SkeletonCircle size={32                |    40 | 44}`                                                                                                      | 5                                                                                                                                 | cart-page, thread-page, messages-page, showcase           | Take an avatar size key (`size="sm"`) so it cannot drift from `Avatar` |
| react-icons `size={18                   |  20}` | 4                                                                                                         | `listing-row/index.tsx:137,152,168,262`                                                                                           | Size icons from CSS (`--size-icon-*`), as everywhere else |
| `next/image width={32} height={32}`     |     1 | `cart-page.tsx:73` (seller avatar)                                                                        | Render `Avatar size="sm"`                                                                                                         |
| Inline `style` with literals            |     1 | `otp-input/index.tsx:222` (hidden input, `width: 0`)                                                      | `className="sr-only"`                                                                                                             |
| Inline `style` with tokens/dynamic only |    61 | progress widths, reveal indices, CSS-var injection                                                        | Legitimate                                                                                                                        |
| Hex in TSX                              |    24 | `dev/components/page.tsx:180-208` swatch table, comments                                                  | Showcase should read swatches from `getComputedStyle`, not a hand copy of `colors.scss`                                           |
| `color="primary"` etc. on `Pill`        |    13 | —                                                                                                         | Variant names, not colors. Legitimate.                                                                                            |

---

## Part C: duplicated per-component styles

### C1. Method

Every rule outside `src/styles/` and the showcase (2,804 rules) was reduced to its set of normalized
`property: value` declarations, skipping interaction rules, keyframes, `transition`, `animation`,
`cursor` and `content`. Every pair of rules in different files was intersected; any intersection of
4+ declarations shared by rules in 3+ files is a cluster (1,223 exact clusters, heavily overlapping).
A second "loose" pass replaced the step of every token (`var(--spacing-300)` → `var(--spacing-*)`)
to find the same shape with different values (902 clusters). Then 23 signature detectors were run
for the expected patterns, and the top clusters were read by hand. Full data:
`audit-captures/styles/duplication.json`.

### C2. The clusters, ranked by lines removable

"Lines" is an estimate of SCSS removed after the replacement (declarations deleted minus the
`@include` or class added), excluding TSX changes.

| #   | Pattern                                       |     Files |     Rules | Shared declarations (core)                                                                                                                                                                                                                                                                                                                                                                                                                                 | Variations                                                                           | Right home                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |                                                                                                                                                                             Est. lines |
| --- | --------------------------------------------- | --------: | --------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | ---------------------------------------------------------------------------------------------------------------- | --- |
| 1   | Flex stack / cluster                          | 147 / 104 | 326 / 166 | `display: flex; flex-direction: column; gap: …` and `display: flex; align-items: center; gap: …`                                                                                                                                                                                                                                                                                                                                                           | gap step; `flex-wrap`; `justify-content: space-between` (23 files, the "header row") | New mixins `stack($gap)`, `cluster($gap, $justify: start, $wrap: false)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |                                                                                                                                                                                   ~450 |
| 2   | Meta / helper text                            |       131 |       226 | `color: var(--color-neutral-700); font-size: var(--font-size-300/400/500)`                                                                                                                                                                                                                                                                                                                                                                                 | size step; a third of them add `line-height`                                         | New typography mixin `meta-text($size: 400)` (sets `--text-secondary`); also fixes the semantic-tier bypass                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |                                                                                                                                                                                   ~250 |
| 3   | Card / surface shell                          |        88 |       106 | `background: var(--surface-raised                                                                                                                                                                                                                                                                                                                                                                                                                          | overlay); border-radius; padding; [border]; [shadow]`                                | radius 300 (58) / 500 (19) / 600 (14) / 200 (13) / 400 (12); padding 400 / 300 / 300-400; border neutral-200 / surface-500 / none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | New mixin `surface-card($tone: raised, $radius: card, $padding: 400, $border: true, $elevation: null)`; a `Card` component is **not** recommended (cards differ in content, not shell) | ~260                                                                                                             |
| 4   | Button reset and icon button                  |   43 + 25 |   51 + 30 | `background: none; border: none; padding: 0; display: flex; align-items: center; justify-content: center` + `width/height: var(--min-touch-target)` (+ `border-radius: var(--radius-circle)`, `color: var(--color-neutral-700)`)                                                                                                                                                                                                                           | circle vs 6px radius; flex vs inline-flex; 44px literal in 7 files                   | `button-reset` mixin for the reset; **`Button iconOnly variant="ghost"` already exists and is bypassed** by: bottom-sheet `.closeButton`, modal `.closeButton`, page-header `.backButton`, photo-viewer `.close`/`.nav`, listing-row `.menuButton`, thread-actions-menu `.trigger`, account-trigger `.guest`, site-search `.toggle`/`.clear`/`.submit`, search-overlay `.closeButton`/`.clearButton`, browse-search `.clear`, order-detail-panel and seller-order-panel `.closeBtn`, shop-members-section `.menuButton`, compose-bar `.actionBtn`/`.sendBtn`, image-preview-strip `.sendBtn`/`.removeBtn`, thread-page `.backBtn`, photo-manager `.retryButton`, onboarding-banner `.close`, toast `.close`. Where the primitive cannot be used (photo overlays), an `icon-button($shape: circle)` mixin |                                                                                                                                                                                   ~300 |
| 5   | Filter option lists (four copies of one file) |         4 |         — | `category-filter`, `condition-filter`, `listing-type-filter`, `species-filter`: 106 lines each, identical except 2 font sizes; each re-implements a checkbox (tick drawn with `border: 2px; transform: rotate(45deg); width 5px; height 9px`), a visually-hidden input and a row                                                                                                                                                                           | `.count` / `.label` font size                                                        | One `filter-option-list.module.scss` shared by the four (or a `FilterOptionList` component), rows rendering the shared **`Checkbox` primitive** (bypassed); `boolean-filter` joins it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |                                                                                                                                                                                   ~320 |
| 6   | Link styled as a button                       |        15 |        16 | 12 identical declarations in listing-detail `.editLink`, error-state `.pageAction`, empty-state `.cta` (primary pill: `background-color: primary-500; border-radius: radius-800; color: white; font-size 600; weight 500; min-height: height-btn-md; padding 200/500`); near copies in buying `.primary/.secondary`, not-found-page, site-footer `.ctaAction`, home-hero `.cta`, shop-highlight `.cta`, checkout-flow `.backLink`, inline-banner `.action` | primary / secondary / light                                                          | `Button` renders only `<button>`; two files already import `button.module.scss` directly to style a `<Link>` (`checkout-complete`, `checkout-button`). Add `href` support to `Button` (renders `next/link`), then delete the copies                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |                                                                                                                                                                                   ~200 |
| 7   | Empty / not-found / error states              |        22 |        24 | `display: flex; flex-direction: column; align-items: center; text-align: center; gap; padding`                                                                                                                                                                                                                                                                                                                                                             | gap 200 / 300; padding                                                               | **`EmptyState` exists and is bypassed** by blocked-members `.empty`, orders and sales `.notFound`, address-step `.empty`, checkout-flow `.empty`, hub-activity `.empty`, photo-gallery `.emptyState`, reviews-section, create-shop-cta, not-found-page. Remaining centered panels (invite-accept, transfer-accept, checkout-complete) → `stack` + `surface-card`                                                                                                                                                                                                                                                                                                                                                                                                                                         |                                                                                                                                                                                   ~180 |
| 8   | List reset                                    |        45 |        46 | `list-style: none; margin: 0; padding: 0` (+ `display: flex; flex-direction: column` in 20)                                                                                                                                                                                                                                                                                                                                                                | gap                                                                                  | New mixin `list-reset`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |                                                                                                                                                                                    ~90 |
| 9   | Truncation and line clamp                     |    29 + 4 |    35 + 5 | `overflow: hidden; text-overflow: ellipsis; white-space: nowrap` (+ `min-width: 0`)                                                                                                                                                                                                                                                                                                                                                                        | clamp 2 / 3 lines                                                                    | New mixins `truncate`, `line-clamp($lines)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |                                                                                                                                                                                    ~80 |
| 10  | Visually hidden (copied)                      |        10 |        10 | all 9 declarations of `.sr-only`                                                                                                                                                                                                                                                                                                                                                                                                                           | `skipLink` reveals on focus                                                          | **Global `.sr-only` exists**; add a `visually-hidden` mixin (the global class becomes `@include visually-hidden`) for module use. Copies: avatar-upload `.hiddenInput`, toast `.held`, flag-bottom-sheet `.radioInput`, the four filters' `.checkboxInput`, condition-selector `.radioInput`, hero-banner-upload `.hiddenInput`, app-shell `.skipLink`                                                                                                                                                                                                                                                                                                                                                                                                                                                   |                                                                                                                                                                                    ~80 |
| 11  | Spinners                                      |         6 |         — | `@keyframes spin` re-declared in button, inline-edit, create-wizard, edit-wizard, hero-banner-upload, role-select (plus the global one, which modules cannot see: CSS Modules scope keyframe names)                                                                                                                                                                                                                                                        | ring size and border                                                                 | New `Spinner` primitive in `components/indicators/` (Button keeps its own) or a `spinner($size)` mixin carrying a single keyframe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |                                                                                                                                                                                    ~80 |
| 12  | Sticky bottom action bar                      |         5 |         5 | `position: fixed; left: 0; right: 0; border-top: 1px solid var(--color-neutral-200); padding: var(--spacing-300) var(--spacing-400); padding-bottom: calc(var(--spacing-300) + var(--shell-bottom-safe))`                                                                                                                                                                                                                                                  | `bottom: 0` vs `var(--shell-bottom-inset)`                                           | New mixin `sticky-action-bar($clears-pill: true)` for cart `.stickyBar`, listing-detail `.stickyBar`, checkout-flow `.bar`, create-wizard and edit-wizard `.footer`; onboarding step footers (4) join                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |                                                                                                                                                                                    ~70 |
| 13  | Hairline dividers                             |        26 |        33 | `height: 1px; background: …` or a lone `border-top: 1px solid …`                                                                                                                                                                                                                                                                                                                                                                                           | color (neutral-200 / surface-500 / neutral-300)                                      | **`Divider` exists** (4 consumers). Standalone rule elements → `<Divider />`; row separators keep `border-bottom` but through a `hairline($side)` mixin                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |                                                                                                                                                                                    ~60 |
| 14  | Horizontal scroll rows                        |        14 |        15 | `display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none` (+ list reset)                                                                                                                                                                                                                                                                                                                                                     | snap or not                                                                          | New mixin `scroll-row($snap: true)`; `ListingScrollStrip` already owns the listing case                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |                                                                                                                                                                                    ~60 |
| 15  | Onboarding option cards and back links        |     3 + 4 |         — | 11 identical declarations on `.card` in step-intent, step-seller-type, seller-onboarding-modal; 8 on `.back` in step-intent, step-seller-type, step-fishing-identity, seller-onboarding-modal                                                                                                                                                                                                                                                              | none                                                                                 | One shared `option-card.module.scss` in `features/members/components/onboarding/`; `.back` → `Button variant="ghost"` or `AppLink`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |                                                                                                                                                                                    ~70 |
| 16  | Avatar renderers outside `Avatar`             |         6 |         — | circle + `object-fit: cover` + initials fallback                                                                                                                                                                                                                                                                                                                                                                                                           | sizes 32 / 40 / 112 / 144                                                            | **`Avatar` exists** and is bypassed by cart-page (seller avatar, `width={32}`), review-step `.avatar`, seller-strip, shop-highlight `.avatarFallback`, invite-accept, profile-header (needs `2xl` 112 / `3xl` 144 sizes added)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |                                                                                                                                                                                    ~70 |
| 17  | Error text                                    |        45 |        49 | `color: var(--color-error-500                                                                                                                                                                                                                                                                                                                                                                                                                              | 700); font-size: var(--font-size-400                                                 | 500); margin: 0`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |                                                                                                                                                           ink 500 vs 700 (decision V4) | New mixin `field-error`; form fields already render errors through the primitives, these are page-level messages | ~50 |

Total for the table: about **2,600 lines**, plus 23 dead classes (~130 lines) = **about 2,700
lines**, 8.5% of all SCSS. The dev showcase is excluded.

### C3. Shared components that exist but are re-implemented inside features

| Shared primitive                          | Re-implementations                                                                                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `controls/button` (`iconOnly`, `variant`) | ~25 hand-rolled 44px icon buttons (C2 #4); ~15 link CTAs styled as buttons (C2 #6); 2 files import `button.module.scss` directly                                          |
| `controls/checkbox`                       | 4 filter lists draw their own tick (C2 #5)                                                                                                                                |
| `controls/radio-button`                   | condition-selector `.radioInput`, flag-bottom-sheet `.radioInput`, create-wizard steps `.radioOption` draw their own radio (registry says radio-button has "no consumer") |
| `controls/avatar`                         | 6 renderers (C2 #16)                                                                                                                                                      |
| `layout/empty-state`                      | ~10 hand-rolled empty states (C2 #7)                                                                                                                                      |
| `layout/divider`                          | ~10 standalone hand-rolled rules (C2 #13)                                                                                                                                 |
| `indicators/pill`                         | dashboard listings and sales `.tabCount`, member-badge `.root` re-type the pill shape (`radius-800; inline-flex; center; font-size`)                                      |
| `indicators/skeleton`                     | **Done**: the five hand-rolled shimmers are gone; the 13 remaining `.skeleton*` rules are layout wrappers around `<Skeleton>`. Only the TSX numeric sizes remain (B6)     |
| global `.sr-only`                         | 10 copies (C2 #10)                                                                                                                                                        |
| global `@keyframes spin`                  | 6 copies (C2 #11)                                                                                                                                                         |

### C4. Dead SCSS (the inverse of `lint:css-keys`)

A class defined in a module that no importer reads as `styles.x`, `styles['x']`, a template prefix
(`styles[\`size${…}\`]`) or a string literal. 117 candidates; 94 are variant classes reached through
dynamic lookup (`styles[variant]`) and are **not** dead. The 23 high-confidence dead classes:

| Module (under `src/`)                                                                     | Dead classes                                                                          |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `app/(frontend)/home.module.scss`                                                         | `.band`, `.bandForest`, `.bandRaised`, `.bandSunken`, `.eyebrowOnForest`, `.heroBand` |
| `features/members/components/account/personal-info/personal-info.module.scss`             | `.availabilityIcon`, `.iconSuccess`, `.iconError`, `.errorText`                       |
| `features/listings/components/create-wizard/steps/photos-step.module.scss`                | `.loadingPlaceholder`, `.loadingText`, `.guidanceTitle`                               |
| `features/listings/components/create-wizard/steps/shipping-step.module.scss`              | `.dimensionsRow`, `.dimensionsLabels`, `.separator`                                   |
| `features/listings/components/photo-manager/photo-manager.module.scss`                    | `.dragging`, `.errorMessage`                                                          |
| `app/(frontend)/auth/confirm/confirm.module.scss`                                         | `.homeLink`                                                                           |
| `components/controls/avatar-upload/avatar-upload.module.scss`                             | `.image`                                                                              |
| `features/listings/components/listing-type-filter/listing-type-filter.module.scss`        | `.count`                                                                              |
| `features/members/components/seller-onboarding-modal/seller-onboarding-modal.module.scss` | `.body`                                                                               |
| `app/(frontend)/dev/components/components.module.scss`                                    | `.groundNav`                                                                          |

No module is orphaned (every `.module.scss` has an importer). Each wave deletes the dead classes in
its own files after a one-line `grep` confirms no reader.

---

## Part D: the plan

Rules for every wave: resting appearance must not change beyond sub-pixel rounding unless the change
is listed in D3 and the owner has approved it. No wave touches interaction states (`:hover`,
`:active`, `:focus*`) or transitions. Waves 2–6 touch disjoint file sets and may run two at a time
(the owner's two-agent limit); Wave 0 and Wave 1 must finish first; Wave 7 runs last.

**Precondition:** the `interaction-system` migration has landed (its five waves in
`docs/audits/2026-12-03-hover-interaction-audit.md`), `colors.scss`, `animations.scss` and
`mixins/interaction.scss` are stable, and this script is re-run so the numbers here are re-based.

### D1. Target architecture

**Three tiers, one master file.**

```
src/styles/
  tokens.scss        THE master library. Every design value in the codebase, and nothing else.
                       Tier 1  Primitives  — ramps, raw values only: --color-*-{step}, --spacing-*,
                               --font-size-*, --font-weight-*, --line-height-*, --letter-spacing-*,
                               --radius-*, --border-width-*, --opacity-*, --duration-*, --easing-*,
                               --size-*-{step}, --z-{step}, $breakpoints (SCSS map, forwarded).
                       Tier 2  Semantic    — roles, var() references to tier 1 only, never a literal:
                               --text-*, --surface-*, --border-*, --fill-*, --state-*, --scrim*,
                               --elevation-*, --focus-*, --motion-*, --ease-*, --gutter-page-*,
                               --width-* (layout measures), --height-* (chrome), --z-{tier name},
                               --radius-card / --radius-control / --radius-pill.
                       Tier 3  Shared component tokens — only for values more than one component
                               must agree on: --size-avatar-*, --size-thumb-*, --height-btn-*,
                               --height-input*, --card-padding.
                       Responsive overrides (md / lg) at the bottom, one block per breakpoint.
  ds.scss            THE module entry. `@forward 'tokens' show $breakpoints;` + `@forward` every
                       mixin file. Every *.module.scss starts with exactly `@use '@/styles/ds' as *;`
  mixins/            breakpoints, typography, layout, interaction, touch-target  (existing)
                     + a11y (visually-hidden), text (truncate, line-clamp, meta-text, field-error),
                       surface (surface-card, hairline), list (list-reset, scroll-row),
                       control (button-reset, icon-button), layout gains stack, cluster,
                       sticky-action-bar
  globals.scss       Once per app: normalize, `@use 'tokens'` (emits :root), base element styles,
                       .sr-only, shell insets, utilities.
  utilities/         unchanged location; under the same lint as modules.
```

Component-private tokens stay in the component's own module as `--{component}-*` custom properties
(the inline-banner / condition-badge / tab-bar-item pattern), defined from tier-2/3 tokens, and the
lint allows a literal there **only** when the comment above it cites the DS line it implements
(tooltip arrow 5px, checkbox tick geometry, toggle knob travel).

Why one file and not eight: the owner asked for "a master library of design tokens in a main styling
scss file"; one file also makes the lint rule trivial ("a literal is allowed in exactly one file").
At about 330 tokens it will be ~650 lines with three tier banners: long, but searchable, and every
value has one home. Splitting by category is what makes `heights.scss` hold widths and sizes today.

**Migration of renamed or merged tokens** (aliases kept for one wave, then deleted in Wave 7):

| Old                                                                      | New                                                                                                                                                                                                                     | Value change |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `src/styles/variables/*.scss` (8 files)                                  | `src/styles/tokens.scss` sections                                                                                                                                                                                       | none         |
| `--color-info-100/200/500/700: #hex`                                     | `--color-info-*: var(--color-primary-*)` (semantic)                                                                                                                                                                     | none         |
| `--spacing-page-sm/md/lg: 16/24/40px`                                    | `--gutter-page-sm/md/lg: var(--spacing-400/600/800)`                                                                                                                                                                    | none         |
| `--size-icon-sm/md/lg` (16/22/24)                                        | `--size-icon-200/500/600` in a full ramp (D2)                                                                                                                                                                           | none         |
| `--z-400 … --z-1200` (numeric tiers)                                     | keep, plus semantic names `--z-sticky` (10/20/100 raw today), `--z-nav-bar`, `--z-top-bar`, `--z-sheet`, `--z-sheet-panel`, `--z-modal`, `--z-modal-panel`, `--z-viewer`, `--z-toast`, `--z-tooltip` as `var()` aliases | none         |
| `--transition-basic/smooth/bounce/color`                                 | deleted (interaction system deprecates them)                                                                                                                                                                            | owned there  |
| `--z-100`, `--width-sheet`, `--height-filter-strip`, `--height-input-sm` | deleted (unused)                                                                                                                                                                                                        | none         |
| `@use '@/styles/mixins/<x>' as *` (about 340 lines in 273 files)         | `@use '@/styles/ds' as *;`                                                                                                                                                                                              | none         |

The DS spec's naming rule (`docs/design/v1/spec.md:14`) is amended in Wave 0: semantic aliases are
allowed in tier 2 and forbidden in tier 1.

### D2. New tokens

All values below are taken from the literals they replace, so adopting them changes nothing visible.

| Group                    | Token                                                                                                                                                                                                                                                    | Value                                                               | Replaces                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Border width (primitive) | `--border-width-hairline` / `-field` / `-strong` / `-heavy`                                                                                                                                                                                              | 1px / 1.5px / 2px / 3px                                             | 223 + 31 + 13 / 22 / 37 / 12 literals                                                          |
| Border color (semantic)  | `--border-subtle`                                                                                                                                                                                                                                        | `var(--color-neutral-200)`                                          | 91 hairlines (value kept; see V2)                                                              |
|                          | `--border-default`                                                                                                                                                                                                                                       | `var(--color-surface-500)`                                          | 29 hairlines; the DS `--c-border`                                                              |
|                          | `--border-muted`                                                                                                                                                                                                                                         | `var(--color-neutral-300)`                                          | 38                                                                                             |
|                          | `--border-strong`                                                                                                                                                                                                                                        | `var(--color-neutral-400)`                                          | 23 (unselected radios, dashed drop zones)                                                      |
|                          | `--border-selected`                                                                                                                                                                                                                                      | `var(--color-primary-500)`                                          | 41 resting selected-state borders                                                              |
|                          | `--border-error`, `--border-warning`                                                                                                                                                                                                                     | `var(--color-error-200/500)`, `var(--color-warning-200)`            | 17                                                                                             |
| Hairline composite       | `--hairline` / `--hairline-default`                                                                                                                                                                                                                      | `var(--border-width-hairline) solid var(--border-subtle / default)` | the two commonest `border` shorthands                                                          |
| Text (semantic)          | `--text-brand` (primary-500), `--text-strong` (neutral-800), `--text-error` (error-700), `--text-error-soft` (error-500), `--text-success` (success-500), `--text-warning` (warning-700), `--text-on-fill` (white), `--text-on-fill-muted` (surface-100) | `var()` of today's value                                            | ~1,000 raw text reads (with `--text-primary/secondary/accent`)                                 |
| Status grounds           | `--surface-success/warning/error/info/brand-soft`                                                                                                                                                                                                        | `var(--color-*-100)`                                                | ~45 backgrounds                                                                                |
| Opacity                  | `--opacity-faint` / `--opacity-muted` / `--opacity-dim`                                                                                                                                                                                                  | 0.5 / 0.6 / 0.7                                                     | 12 / 14 / 3 (+0.8, 0.85 once each → `--opacity-soft: 0.85`, decision for 0.8)                  |
| Line height              | `--line-height-none`                                                                                                                                                                                                                                     | 1                                                                   | 11                                                                                             |
| Size ramp: icons         | `--size-icon-100…700`                                                                                                                                                                                                                                    | 14 / 16 / 18 / 20 / 22 / 24 / 32                                    | 12 × 14px, 17 × 16px, 24 × 18px, 18 × 20px, 5 × 22px, 13 × 24px, 12 × 32px                     |
| Size: avatars            | `--size-avatar-xs/sm/md/lg/xl/2xl/3xl`                                                                                                                                                                                                                   | 24 / 32 / 40 / 48 / 64 / 112 / 144                                  | `Avatar` TSX map, `SkeletonCircle` props, profile-header                                       |
| Size: thumbnails         | `--size-thumb-sm/md/lg/xl/2xl`                                                                                                                                                                                                                           | 48 / 60 / 80 / 96 / 120                                             | order-card 60, blocked/following rows 72→ see note, cart-item 80, order panels 96, uploads 120 |
| Size: controls           | `--size-check` (22px, the checkbox/radio box), `--size-toggle-track-w/h`                                                                                                                                                                                 | from the primitives                                                 | filter/radio re-implementations                                                                |
| Measures                 | `--width-measure-narrow` (280px), `--width-tooltip` (220px), `--width-filter-panel` (260px), `--width-thread-list` (340/380 → two tokens), `--width-auth-card` (420px), `--width-wizard` (680px), `--width-popover` (200px)                              | as stated                                                           | 11 / 7 / 2 / 3 / 2 / 4 / 7                                                                     |
| Reading measures         | `--measure-xs` 16ch, `--measure-sm` 20ch, `--measure-md` 44ch, `--measure-lg` 60ch (+ 18/40/46/52ch kept as-is until V11)                                                                                                                                | as stated                                                           | 4 + 3 + … `ch` literals                                                                        |
| Z-index (local)          | `--z-local-1…4`, `--z-local-under` (-2)                                                                                                                                                                                                                  | 1…4, -2                                                             | 10 × 2, 4 × 3, 1 × 4, 4 × -2; `--z-sticky` for the 8 × 10 / 6 × 20 page bars                   |
| Underlines               | `--underline-offset-tight` (2px), `--underline-offset` (3px), `--underline-thickness-strong` (2px)                                                                                                                                                       | as stated                                                           | 15 (coordinate with `--link-underline-*`)                                                      |
| Blur                     | `--blur-scrim` (4px)                                                                                                                                                                                                                                     | 4px                                                                 | create-wizard, edit-wizard saving overlays                                                     |
| Shadows                  | `--shadow-text-on-photo` (two-step), `--ring-selected` = `inset 0 0 0 var(--border-width-strong) var(--border-selected)`, `--ring-field` (1.5px surface-800), `--edge-accent` = `inset var(--border-width-heavy) 0 0 var(--color-accent-500)`            | composed from the above                                             | 31 inline shadows; every px inside a shadow becomes a border-width or spacing token            |
| Radius (semantic)        | `--radius-card` (radius-300 today), `--radius-control` (radius-400), `--radius-pill` (radius-800)                                                                                                                                                        | `var()`                                                             | 58 / 12 / 15 uses; makes V3 a one-line decision                                                |

### D3. Intentional consolidations (visible; each needs an owner decision)

None of these happens by default. If the owner says no, the token in D2 keeps today's value and the
refactor stays invisible.

| #   | Consolidation                           | Before → after                                                                                                                       | Places | Visibility                                                         | Recommendation                                               |
| --- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -----: | ------------------------------------------------------------------ | ------------------------------------------------------------ |
| V1  | Body line height onto the DS ramp       | `1.5` (26) and `1.4` (7) → `--line-height-300` (1.45)                                                                                |     33 | ≤0.7px per line at 14px; a 4-line paragraph moves 2–3px            | Merge                                                        |
| V2  | One hairline color, the DS `--c-border` | `neutral-200` #efefed (91) and `neutral-300` #e0dfdc (38) → `surface-500` #d9ccba                                                    |    129 | Clearly visible: cool near-white rules become warm sand and darker | Owner's call; it is the DS value                             |
| V3  | Card radius to the DS 10px              | `--radius-card` 8px → 10px (58 cards), 12px cards (19) stay `radius-500` unless chosen                                               |     58 | 2px rounder corners                                                | Owner's call                                                 |
| V4  | One error ink                           | `error-500` #b91c1c (39) → `error-700` #7a1010                                                                                       |     39 | Error text darker red                                              | Merge (contrast)                                             |
| V5  | Secondary text below the contrast floor | `neutral-600` (14), `neutral-500` (12), `neutral-400` (10) as `color` on sand → `--text-secondary`                                   |    ~36 | Gray text darker; fixes A-S6 failures                              | Merge (it is an a11y fix; confirm the decorative ones first) |
| V6  | Near-disabled opacities                 | `0.4` (2), `0.35` (2, swiper) → `--opacity-disabled` 0.38                                                                            |      4 | Imperceptible                                                      | Merge                                                        |
| V7  | Odd icon sizes                          | `26px` → 24 (settings-row, 1); `3px` → 2 (pagination, photo-manager, 2); `9px` → 8 dot (via filters, removed by C2 #5)               |      3 | ≤2px                                                               | Merge                                                        |
| V8  | Tracking                                | `-0.01em` → `--letter-spacing-100` (-0.02em), personal-info                                                                          |      1 | Imperceptible                                                      | Merge                                                        |
| V9  | Bare element headings                   | `utilities/typography.scss` `h1`–`h6` (raw sizes and bold weights) → the DS mixins' values, or removed so only mixins style headings | global | Any heading not using a mixin changes size and weight              | Owner's call; audit consumers first                          |
| V10 | Reading measures in `ch`                | 16/18/20ch → 20ch; 40/44/46ch → 44ch; 52/60ch → 60ch                                                                                 |     16 | Line wraps move in titles and descriptions                         | Owner's call                                                 |
| V11 | Filter list font sizes                  | the four filters differ only by 13px vs 14px count/label text; one shared stylesheet picks 14px                                      |      2 | 1px                                                                | Merge                                                        |

### D4. Mixins and components, in waves

Each wave is sized for one agent; no two waves touch the same file. Line and file counts are today's.

**Wave 0: foundation (`src/styles/**`, new files in `stylelint/`and`scripts/` only; no module
files).\*\* Depends on the interaction-system work having landed.

1. Create `src/styles/tokens.scss` from the eight `variables/*.scss` files, unchanged values, in
   the three tiers; add every D2 token at today's values; add the D1 aliases. Delete
   `variables/`; point `globals.scss` and `heights`/`typography` responsive blocks at it.
2. Create `src/styles/ds.scss` (`@forward` tokens' `$breakpoints` and every mixin file).
3. Add mixins, each with a doc comment naming its source cluster:

   ```scss
   // mixins/a11y.scss
   @mixin visually-hidden;
   // mixins/text.scss
   @mixin truncate; // + min-width: 0
   @mixin line-clamp($lines);
   @mixin meta-text($size: var(--font-size-400)); // color: var(--text-secondary)
   @mixin field-error; // color: var(--text-error); font-size 400; margin 0
   // mixins/surface.scss
   @mixin surface-card(
     $tone: raised,
     $radius: var(--radius-card),
     $padding: var(--spacing-400),
     $border: false,
     $elevation: null
   );
   @mixin hairline($side: bottom, $color: var(--border-subtle));
   // mixins/list.scss
   @mixin list-reset;
   @mixin scroll-row($snap: true, $gap: var(--spacing-300));
   // mixins/control.scss
   @mixin button-reset; // background none, border 0, padding 0, font inherit, color inherit
   @mixin icon-button($shape: circle); // 44px, centered, button-reset
   // mixins/layout.scss (extend)
   @mixin stack($gap: var(--spacing-300));
   @mixin cluster($gap: var(--spacing-200), $justify: flex-start, $wrap: false);
   @mixin sticky-action-bar($clears-pill: true);
   ```

4. Rewrite `globals.scss` `.sr-only` as `@include visually-hidden`; tokenize
   `utilities/typography.scss`, `tables.scss`, `swiper.scss` (values unchanged unless V6/V9).
5. Write the guard scripts (D5) in **report-only** mode; do not touch `.stylelintrc.json` or
   `package.json` (Wave 7 owns them).
6. Update `src/styles/CLAUDE.md` (token table, tiers, mixin catalog) and amend
   `docs/design/v1/spec.md:14`.

**Wave 1: shared primitives (`src/components/**`, 59 modules, 6,710 lines).** Adopt `ds`, tokens
and mixins in every module. Extend the APIs other waves need:

- `Button`: `href?: string` (renders `next/link` with the same classes), so link CTAs can use it.
- `Avatar`: `xl` / `2xl` / `3xl` sizes; sizes read `--size-avatar-*`.
- `Skeleton` / `SkeletonCircle`: accept token keys (`size="sm"` = avatar sm; `height="row"`).
- `EmptyState`: a `compact` density and an `action` slot (covers the dashboard empties).
- New `indicators/spinner` (one keyframe, `size` prop) unless Button's own suffices.
- Replace bypasses inside this tree: bottom-sheet, modal, page-header, photo-viewer close buttons →
  `Button iconOnly` (or `icon-button` on photo overlays); toast `.held` → `visually-hidden`;
  error-state `.pageAction` and empty-state `.cta` → `Button href`; dashboard `.tabCount` stays in
  Wave 3.
- Delete `avatar-upload` `.image`.

**Wave 2: listings (`src/features/listings/**`, 50 modules, 6,030 lines).** Biggest single win:
merge the four filter stylesheets into one rendering `Checkbox`(C2 #5, V11); condition-selector
radios →`RadioButton`; seller-strip avatar → `Avatar`; listing-row icon buttons and `size={18|20}`icons; create/edit wizard footers
→`sticky-action-bar`; dead classes in photos-step, shipping-step, photo-manager,
listing-type-filter.

**Wave 3: page bodies (`src/app/(frontend)/**`except`dev/components`, 26 modules, 3,802 lines).**
listing-detail `.editLink`→`Button href`; cart `.stickyBar`→`sticky-action-bar`; cart seller
avatar → `Avatar`; orders/sales `.notFound`and blocked-members`.empty`→`EmptyState`;
thread-page (26 literals, the most in product code); `.tabCount`→`Pill`; Skeleton sizes in
cart-page, payouts, orders-page, shop settings/create; dead `home.module.scss`bands and`confirm` `.homeLink`.

**Wave 4: members, shops, shell (`src/features/{members,shops,shell}/**`, 46 modules, 4,792
lines).** Onboarding option card + back link (C2 #15); profile-header → `Avatar 2xl/3xl`;
invite-accept → `Avatar`; shell icon buttons (account-trigger, site-search) →
`Button iconOnly`; onboarding step footers → `sticky-action-bar`; app-shell `.skipLink`→`visually-hidden` + focus reveal; personal-info and seller-onboarding-modal dead classes.

**Wave 5: messaging, orders, checkout, cart, dashboard
(`src/features/{messaging,orders,checkout,cart,dashboard}/**`, 49 modules, 5,117 lines).**
compose-bar and image-preview-strip icon buttons; order panels' `.closeBtn`; review-step avatar →
`Avatar`; checkout-flow `.bar`→`sticky-action-bar`; address-step / checkout-flow / hub-activity
empties → `EmptyState`; `checkout-complete`and`checkout-button`stop importing`button.module.scss`and use`Button href`.

**Wave 6: everything else (`src/features/{editorial,auth,reviews,addresses,blocks,flags,follows,
watchlist}/**`and`src/app/(frontend)/dev/components/**`, 34 modules, 3,744 lines).**
flag-bottom-sheet radios → `RadioButton`; home-hero and shop-highlight CTAs → `Button href`;
shop-highlight avatar fallback → `Avatar` (seller-strip's is in Wave 2);
recently-sold-ticker and category-tiles scroll rows; otp-input inline style → `sr-only`; the
showcase stops `@use`-ing variables files and reads swatches from computed style.

**Wave 7: guards on, aliases off (config and docs only: `.stylelintrc.json`, `package.json`,
root `CLAUDE.md`, `docs/design/v1/components/placement.md`).** Flip every D5 check from
report-only to failing; delete the D1 migration aliases (the lint proves nothing reads them); record
the new SCSS budget; update the root `CLAUDE.md` token count and the "three layers" section.

### D5. Guards

All without new dependencies (`stylelint-declaration-strict-value` and the `scale-unlimited`
plugin are not installed; the repo's own plugin pattern in `stylelint/` is the better fit).

1. **Extend `nessi/no-raw-design-values`** (`stylelint/no-raw-design-values.mjs`):
   - Scope: every `.scss` under `src/` (not just `*.module.scss`), except `src/styles/tokens.scss`.
   - New checks, each with the B1 allowlist: lengths in spacing, size, radius, border-width,
     outline, font-size, line-height, letter-spacing, underline, blur and shadow properties;
     unitless `z-index` outside `{-1, 0, 1}`; `opacity` outside `{0, 1}`; `line-height` numbers;
     `border-radius: 50%`.
   - Component-tier escape hatch: a literal inside a `--{component}-*` custom property definition is
     allowed when the preceding comment contains `DS:` and a `docs/design/v1/` path.
2. **New `nessi/semantic-colors-only`**: `var(--color-<ramp>-<step>)` is an error in module files;
   modules read `--text-*`, `--surface-*`, `--border-*`, `--fill-*`. Allowlist file-by-file only for
   data-viz (sparkline) with a comment.
3. **New `nessi/ds-entry-only`**: a module may `@use` only `@/styles/ds`; no relative paths into
   `src/styles/`, no `variables`/`tokens` import (stops the showcase's second `:root`).
4. **`scripts/check-unused-tokens.mjs`**: fails when a tier-2 or tier-3 token has no reader under
   `src/`; tier-1 ramps are exempt. Wired into `pnpm lint:styles`.
5. **`scripts/check-dead-classes.mjs`** (the inverse of `check-css-module-keys.mjs`, same
   conservative parsing): fails on a class no importer can reach; modules whose importers use
   dynamic `styles[...]` are reported, not failed. Wired into `pnpm lint:css-keys`.
6. **`scripts/scss-budget.mjs`**: total code lines of `src/**/*.scss` excluding
   `dev/components` must stay at or below the post-refactor figure plus 2% (record it in the script
   when Wave 7 runs; today: 24,422 code lines including the showcase); any single module over 400 code lines
   fails (today: `listing-detail` 467, `thread-page` 441 total lines; ratchet down, never up).
7. Keep the existing `declaration-property-value-disallowed-list` uppercase rule.

### D6. Verifying that nothing changed

The executing agents cannot run a browser; a verifier can. The verifier runs this once per wave,
against **production builds** (`pnpm build && pnpm start -p 3001`), never a dev server.

**Baseline:** build the commit before the wave, capture; build the wave's commit, capture; diff. Use
the dense seed (`supabase/seeds/audit-density.sql`) unchanged between the two runs.

**Pages** (the existing `scripts/audit-capture.mjs` and `audit-capture-signed-in.mjs` surface
lists, plus): `/dev/components` (every primitive in every variant, the cheapest broad check), `/`,
`/search?q=reel`, `/category/reels`, `/listing/<active>`, `/listing/<sold>`, `/cart` (guest and
filled), `/checkout`, `/shop/<slug>`, `/member/<slug>`, `/sell`, `/buying`, `/help`, a 404,
`/dashboard`, `/dashboard/listings`, `/dashboard/listings/new` (each step), `/dashboard/orders`,
`/dashboard/sales`, `/dashboard/messages` and a thread, `/dashboard/notifications`,
`/dashboard/account` and its sub-pages, `/dashboard/shop/settings`, `/onboarding` (each step), and
the open state of: login dialog, nav gate sheet, filter panel, search overlay, photo viewer, a
confirmation dialog, a toast.

**Widths:** 320, 390, 768, 1024, 1440 (height 900, full page).

**Determinism:** `page.emulateMedia({ reducedMotion: 'reduce' })`; `page.clock.setFixedTime` to one
instant for relative dates; await `document.fonts.ready`; scroll to the bottom and back so lazy
images load, then wait for network idle; inject `* { caret-color: transparent }`; mask live regions
(presence dots, "N watching", timestamps) with Playwright's `mask` option.

**Two checks, both must pass:**

1. **Computed-style diff (exact).** For waves that do not change the DOM, walk every element in
   document order and record `getComputedStyle` for: `display, position, top/right/bottom/left,
width, height, min/max-*, margin-*, padding-*, gap, flex-*, grid-template-*, align-*, justify-*,
border-*-width/style/color, border-*-radius, background-color, background-image, box-shadow,
color, opacity, font-family, font-size, font-weight, line-height, letter-spacing,
text-transform, text-overflow, white-space, overflow-*, z-index, outline-*` plus
   `getBoundingClientRect()` rounded to 0.5px. Any difference not listed in the wave's
   intentional-change manifest (D3 items the owner approved, with selectors) fails. For waves that
   do change the DOM (component adoption), key elements by text content and role and compare only
   matched elements, then rely on check 2.
2. **Pixel diff.** `@playwright/test` (installed, 1.58.2) `expect(page).toHaveScreenshot()` with
   `threshold: 0.1` (per-pixel YIQ distance) and, per screenshot, `maxDiffPixelRatio: 0.001`
   (0.1% of the image) **and** `maxDiffPixels: 200`, whichever is smaller; `animations: 'disabled'`,
   `caret: 'hide'`, `scale: 'css'`. Above the threshold the verifier attaches the before, after and
   diff images to the wave report and the wave is reworked, not re-baselined. Baselines are
   regenerated only after the owner approves a D3 item, and only for the pages that item touches.

Output goes to the git-ignored `audit-captures/style-refactor/<wave>/`.

---

## Noticed outside the brief

- 14 `color: var(--color-neutral-600)` on sand (contrast failures per `src/styles/CLAUDE.md`), four
  of them on `@include micro-label` labels; folded into V5.
- `checkout-complete` and `checkout-button` import another component's CSS module
  (`button.module.scss`) to style a `<Link>`. It works, but it is a private-API dependency that
  breaks the moment Button renames a class; D4 Wave 1 (`Button href`) removes the need.
- The root `CLAUDE.md` token count (198) and `placement.md` ("eight hand-rolled dividers") are stale.
