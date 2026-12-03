# Style refactor: hand-off to the feature waves (2026-12-03)

> **Status: complete.** Wave 7 ran on 2026-12-03: the baseline file and `pendingTokens` are
> deleted, every guard applies to every stylesheet, and the deprecated `--transition-basic` /
> `--transition-color` are gone. This file is the record of how the waves worked; the living rules
> are in `src/styles/CLAUDE.md`.

Waves 0 (foundation) and 1 (shared components) of the plan in
`docs/audits/2026-12-03-style-architecture-audit.md` (Part D) are done. This file is the contract
for Waves 2–6. Read it, then `src/styles/CLAUDE.md` (architecture, tiers, mixin catalog, literal
allowlist), then the stylesheets in your wave.

## 1. The rules

1. Every stylesheet starts with exactly `@use '@/styles/ds' as *;` and nothing else from
   `src/styles/` (`sass:*` modules are fine). Never load `tokens.scss`.
2. No literal design values: every length, line-height, opacity and z-index is a token. The
   allowlist (zeros, `100%`, `50%` centering, flex factors, grid lines, `fr`, `aspect-ratio`,
   `1em`, `%` in `flex`/`translate()`, keyframe bodies, durations, photo films…) is in
   `src/styles/CLAUDE.md`. A literal only one component needs goes in a `--{component}-*` custom
   property whose comment cites the DS line (`// DS: docs/design/v1/… — …`), or in tier 3 of
   `tokens.scss` under "Single-surface measures".
3. No raw palette reads (`var(--color-neutral-700)`, `var(--color-white)`) outside `src/styles/`.
   Read the role. Hover / press / focus rules are the interaction system's and are exempt — do not
   touch them.
4. Use the mixin when the block is the mixin, and the shared component when the element is the
   component (tables in §3).
5. Resting appearance must not change except through the approved consolidations V1–V11 (§4).
   Anything else you knowingly change, list in your report.
6. Delete the dead classes in your files (`pnpm lint:css-keys` lists them once your files leave
   the baseline).

**Guards.** `pnpm lint:styles` = stylelint (`nessi/no-literal-values`, `nessi/semantic-colors-only`,
`nessi/ds-entry-only` plus the existing rules) + `scripts/check-unused-tokens.mjs`.
`pnpm lint:css-keys` = missing classes + `scripts/check-dead-classes.mjs`.

## 2. Shrinking the baseline

`stylelint/design-system-baseline.json`:

- `files` — the 205 stylesheets not migrated yet. The three new stylelint rules and the dead-class
  check skip them. When you migrate a file, **delete its line**, then run
  `pnpm stylelint <your files>` and `pnpm lint:css-keys` until clean. Never add a file back; a new
  stylesheet is born outside the baseline.
- `pendingTokens` — 23 tier-2/3 tokens added for you (`--width-thread-list`, `--z-sheet`,
  `--height-purchase-bar`, `--underline-offset`, `--ring-selected`, …). `pnpm lint:tokens` fails
  when one of them is read and still listed: when you adopt one, delete it from the list.
  `--state-pressed`, `--ease-exit` and `--fill-accent-soft` are interaction-owned; leave them.

Wave 7 turns the remaining list into an error by deleting the baseline (it must be empty).

## 3. Mapping tables

### 3a. Raw palette → semantic token (resting declarations)

| Raw read                                | As `color`                                                                                        | As `background`                                                          | As `border` / ring                                                                 |
| --------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `--color-neutral-900`                   | `--text-primary`                                                                                  | `--surface-inverse` (toast, tooltip)                                     | —                                                                                  |
| `--color-neutral-800`                   | `--text-strong`                                                                                   | —                                                                        | —                                                                                  |
| `--color-neutral-700`                   | `--text-secondary`                                                                                | —                                                                        | —                                                                                  |
| `--color-neutral-600`                   | `--text-secondary` (V5); disabled label `--text-disabled`; glyph `--icon-muted`                   | `--fill-muted`                                                           | `--border-contrast`                                                                |
| `--color-neutral-500` / `-400`          | `--text-secondary` (V5); decorative glyph `--icon-subtle`; disabled glyph `--text-disabled-faint` | `--fill-indicator-idle` (500)                                            | `--border-control` (400)                                                           |
| `--color-neutral-300`                   | —                                                                                                 | `--fill-track` (meter / progress track)                                  | `--border-default` (V2)                                                            |
| `--color-neutral-200`                   | —                                                                                                 | `--surface-neutral` (chip ground); a 1px rule → `--border-default` (V2)  | `--border-default` (V2)                                                            |
| `--color-neutral-100`                   | —                                                                                                 | `--surface-neutral-soft`                                                 | —                                                                                  |
| `--color-white`                         | `--text-on-fill`                                                                                  | `--surface-knob` (toggle knob only); pager dot `--fill-indicator-active` | `--border-on-fill`                                                                 |
| `--color-primary-500`                   | `--text-brand`                                                                                    | `--fill-primary`                                                         | `--border-brand`; selected `--border-selected`                                     |
| `--color-primary-600` / `-700`          | `--text-brand-strong` / `--text-brand-deep`                                                       | gradient end `--fill-primary-deep` (700)                                 | —                                                                                  |
| `--color-primary-400` / `-300`          | —                                                                                                 | `--fill-brand-mark` (400)                                                | `--border-on-nav` (400), `--border-brand-soft` (300)                               |
| `--color-primary-100`                   | —                                                                                                 | `--surface-brand-soft`                                                   | —                                                                                  |
| `--color-accent-800`                    | `--text-accent`                                                                                   | —                                                                        | —                                                                                  |
| `--color-accent-700`                    | — (fails as text)                                                                                 | `--fill-accent-strong` (also a star glyph)                               | `--fill-accent-strong` in an edge shadow                                           |
| `--color-accent-500`                    | — (never text)                                                                                    | `--fill-accent`                                                          | `--border-accent`                                                                  |
| `--color-accent-200` / `-100`           | on green: `--text-on-nav-accent` (200)                                                            | `--fill-accent-soft` (200), `--surface-accent-soft` (100)                | —                                                                                  |
| `--color-surface-100`                   | `--text-on-fill-muted`                                                                            | `--surface-overlay`                                                      | —                                                                                  |
| `--color-surface-200` / `-300` / `-400` | `-300` on green: `--text-on-nav`; `-400`: `--text-on-nav-soft`                                    | `--surface-raised` / `--surface-page` / `--surface-sunken`               | `-400`: `--border-soft`                                                            |
| `--color-surface-500`                   | on green: `--text-on-nav-quiet`                                                                   | `--surface-sunken-strong`                                                | `--border-default` (the DS `--c-border`)                                           |
| `--color-surface-600`                   | —                                                                                                 | `--fill-skeleton`                                                        | `--border-strong`                                                                  |
| `--color-surface-800`                   | `--text-warm-muted` (icons, 24px+)                                                                | —                                                                        | `--border-field`; ring `--ring-field`                                              |
| `--color-surface-900`                   | `--text-warm`                                                                                     | —                                                                        | —                                                                                  |
| `--color-error-500` / `-700`            | `--text-error` (V4: one ink, error-700)                                                           | `--fill-error` (500)                                                     | `--border-error` (500), `--border-error-strong` (700), `--border-error-soft` (200) |
| `--color-error-100`                     | —                                                                                                 | `--surface-error`                                                        | —                                                                                  |
| `--color-success-500` / `-700`          | `--text-success` / `--text-success-strong`                                                        | `--fill-success` (500), `--surface-success` (100)                        | `--border-success`, `--border-success-soft` (200)                                  |
| `--color-warning-700` / `-500`          | `--text-warning` (700)                                                                            | `--fill-warning` (500), `--surface-warning` (100)                        | `--border-warning` (200)                                                           |
| `--color-info-*`                        | `--text-info` (700)                                                                               | `--fill-info` (500), `--surface-info` (100)                              | `--border-info` (200)                                                              |
| `--color-destructive-500`               | `--text-danger`                                                                                   | `--fill-danger`                                                          | —                                                                                  |

If a role you need is missing, add it to tier 2 (§ "How to add a token" in `src/styles/CLAUDE.md`)
rather than reading the ramp.

### 3b. Literal → token

| Literal                                                   | Token                                                                                                                                                       |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `1px` / `1.5px` / `2px` / `3px` / `4px` borders and rings | `--border-width-hairline` / `-field` / `-strong` / `-heavy` / `-ring`                                                                                       |
| `1px solid <hairline color>`                              | `var(--hairline)`, or `@include hairline($side)`                                                                                                            |
| `1px` rule height / width                                 | `--border-width-hairline` (or the `Divider` component)                                                                                                      |
| `44px`                                                    | `--min-touch-target` (a button height is `--height-btn-md`)                                                                                                 |
| `36px` / `28px` / `52px` control heights                  | `--height-btn-sm` / `-xs` / `-lg`; `48px` field `--height-input`                                                                                            |
| icons `14 16 18 20 22 24 32px`                            | `--size-icon-100 … 700`                                                                                                                                     |
| avatars `24 32 40 48 64 112 144px`                        | `--size-avatar-xs … 3xl` — or render `<Avatar size>`                                                                                                        |
| thumbnails `48 60 80 96 120 148px`                        | `--size-thumb-sm / md / lg / xl / 2xl / 3xl`                                                                                                                |
| `80px` purchase bar                                       | `--height-purchase-bar`                                                                                                                                     |
| `64px` sidebar rail                                       | `--width-sidebar-rail`                                                                                                                                      |
| `200 220 260 280 340 380 420 680px`                       | `--width-popover`, `--width-tooltip`, `--width-filter-panel`, `--width-measure-narrow`, `--width-thread-list(-lg)`, `--width-auth-card`, `--width-wizard`   |
| `16–24ch` / `38–46ch` / `52–60ch`                         | `--measure-sm` / `--measure-md` / `--measure-lg` (V10)                                                                                                      |
| `line-height: 1` / `1.2` / `1.3` / `1.4·1.45·1.5` / `1.6` | `--line-height-none` / `-100` / `-200` / `-300` (V1) / `-400`                                                                                               |
| `opacity: .35–.4` / `.5` / `.6` / `.7` / `.8` / `.85`     | `--opacity-disabled` (V6) / `-faint` / `-muted` / `-dim` / `-high` / `-soft`                                                                                |
| `z-index: 2 / 3 / 4 / -2`                                 | `--z-local-2 / 3 / 4 / under` (inside `isolation: isolate`)                                                                                                 |
| `z-index: 10 / 20` (page sticky bars)                     | `--z-sticky` / `--z-sticky-raised`                                                                                                                          |
| `--z-500 … --z-1200`                                      | `--z-filter-strip`, `--z-nav-bar`, `--z-top-bar` / `--z-sheet`, `--z-sheet-panel`, `--z-modal`, `--z-modal-panel`, `--z-viewer`, `--z-toast`, `--z-tooltip` |
| `85vh` sheet cap                                          | `--height-sheet-max`                                                                                                                                        |
| `blur(4px)`                                               | `blur(var(--blur-scrim))`                                                                                                                                   |
| `text-underline-offset: 2px / 3px`, thickness `2px`       | `--underline-offset-tight` / `--underline-offset` / `--underline-thickness-strong`                                                                          |
| text-shadow on a photo                                    | `--shadow-text-on-photo` / `-strong`                                                                                                                        |
| `inset 0 0 0 2px <selected>`                              | `--ring-selected`; `inset 0 0 0 1.5px <field>` → `--ring-field`                                                                                             |
| `border-radius: 50%`                                      | `--radius-circle`; `999px` / `--radius-800` → `--radius-pill`                                                                                               |
| card corner `--radius-300` (8px)                          | `--radius-card` (10px, V3); fields `--radius-control`                                                                                                       |
| `16/24/40px` page gutters                                 | `--gutter-page-sm / md / lg`                                                                                                                                |
| spinner `0.7s` / `1s`                                     | `--duration-spin-fast` / `--duration-spin` (or `<Spinner>`)                                                                                                 |
| a `-Npx` offset                                           | `calc(var(--token) * -1)`                                                                                                                                   |

### 3c. Block → mixin

| Block (by hand)                                                                | Mixin                                                                                |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `display: flex; flex-direction: column; gap`                                   | `stack($gap)` (`stack(null)` without a gap)                                          |
| `display: flex; align-items: center; gap [justify] [wrap]`                     | `cluster($gap, $justify, $wrap)`                                                     |
| …plus `justify-content: space-between` (a heading row)                         | `section-header($gap)`                                                               |
| centered column with `text-align: center`                                      | `centered-state($gap)` — or `EmptyState`                                             |
| `list-style: none; margin: 0; padding: 0`                                      | `list-reset`                                                                         |
| `overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0` | `truncate`                                                                           |
| `-webkit-line-clamp: N` block                                                  | `line-clamp(N)`                                                                      |
| quiet meta line (`--text-secondary` + a small size)                            | `meta-text($size)`                                                                   |
| page-level error text                                                          | `text-error($size)`                                                                  |
| field label / helper / error / shell / disabled                                | `field-label`, `field-help`, `field-error`, `field-shell`, `field-disabled`, `field` |
| card ground + radius + padding [+ hairline] [+ shadow]                         | `surface-card($ground, $radius, $padding, $border, $elevation)`                      |
| one-sided 1px separator                                                        | `hairline($side, $color)`                                                            |
| horizontal scroll strip                                                        | `scroll-row($snap, $gap)`                                                            |
| fixed bottom action bar                                                        | `sticky-action-bar($clears-pill, $ground)`                                           |
| `background: none; border: 0; padding: 0; …` on a `<button>`                   | `button-reset`                                                                       |
| 44px round icon control over a photo                                           | `icon-button($shape)`                                                                |
| copied `.sr-only` declarations                                                 | `visually-hidden` (`visually-hidden-focusable` for a skip link)                      |
| own `@keyframes spin` ring                                                     | `spinner($size, $width, $period)` — or `<Spinner>`                                   |

### 3d. Hand-rolled element → shared component

| Hand-rolled                                                        | Use                                                                                                                                                                  |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------ |
| a `<Link>` styled as a pill button; importing `button.module.scss` | `<Button href="/x" variant=… size=…>` (disabled renders no `href`; `loading` swallows the click)                                                                     |
| a 44px icon-only `<button>` (close, back, menu, send, clear)       | `<Button iconOnly variant="quiet" ariaLabel="…" className={styles.place}>` — the class sets position, ink and glyph size only. Filled ones: `variant="primary"` etc. |
| an avatar circle with initials / `next/image width={32}`           | `<Avatar size="xs…3xl">` (xl 64, 2xl 112, 3xl 144 are new)                                                                                                           |
| a centered "nothing here" block                                    | `<EmptyState>` — `compact` for a panel in a dashboard page, `action` for custom buttons                                                                              |
| a spinner                                                          | `<Spinner size="sm                                                                                                                                                   | md  | lg" label?>` |
| the four filter option lists                                       | `<FilterOptionList legend options selected onChange counts>` (`@/components/controls`)                                                                               |
| `Skeleton height={80}` / `SkeletonCircle size={32}`                | `height="thumb-lg"`, `SkeletonCircle size="sm"` (token keys; numbers still work)                                                                                     |
| a standalone 1px rule element                                      | `<Divider />`                                                                                                                                                        |
| a pill-shaped count / badge                                        | `<Pill>`                                                                                                                                                             |
| a hand-drawn radio / checkbox                                      | `RadioButton` / `Checkbox`                                                                                                                                           |

## 4. Approved consolidations (apply where your files have them)

V1 line-heights 1.4 / 1.5 → `--line-height-300` (1.45). V2 hairline borders and 1px rules in
neutral-200 / neutral-300 → `--border-default` (sand). V3 card corners → `--radius-card` (10px).
V4 error text → `--text-error` (error-700). V5 quiet gray text in neutral-400/500/600 →
`--text-secondary` (decorative glyphs → `--icon-*`, disabled labels → `--text-disabled`, both keep
their value). V6 opacities .35/.4 → `--opacity-disabled`. V7 26px → 24, 3px → 2 (see the note
below). V8 −0.01em → `--letter-spacing-100`. V9 bare headings (done globally). V10 `ch` measures
(§3b). V11 filter list text (done in `FilterOptionList`).

Wave 1 kept the pagination bar at 3px (`--size-track-thin`): its own comment cites the DS's 3px,
so V7's 3 → 2 was not applied there; photo-manager (Wave 2) is the other V7 site.

## 5. Wave file lists (non-overlapping)

Every path is in the baseline today. Run two waves at a time at most.

| Wave | Files                                                                                                                                                                                          | Highlights                                                                                                                                                                                                                                                                                                                        |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2    | `src/features/listings/**` (50)                                                                                                                                                                | adopt `FilterOptionList` in category/condition/listing-type/species filters and delete their four stylesheets; condition-selector → `RadioButton`; seller-strip → `Avatar`; listing-row icon buttons and `size={18                                                                                                                | 20}`; wizard footers → `sticky-action-bar(false)`; `blur(4px)`→`--blur-scrim`; dead classes in photos-step, shipping-step, photo-manager, listing-type-filter |
| 3    | `src/app/(frontend)/**` except `dev/components` (26)                                                                                                                                           | listing-detail `.editLink` → `Button href`; cart `.stickyBar` → `sticky-action-bar`; cart seller avatar → `Avatar sm`; orders/sales `.notFound`, blocked-members `.empty` → `EmptyState`; thread-page; `.tabCount` → `Pill`; Skeleton token keys; dead `home.module.scss` bands, confirm `.homeLink`                              |
| 4    | `src/features/{members,shops,shell}/**` (46)                                                                                                                                                   | onboarding option card + back link; profile-header → `Avatar 2xl/3xl`; invite-accept → `Avatar`; account-trigger, site-search icon buttons → `Button iconOnly`; step footers → `sticky-action-bar(false)`; app-shell `.skipLink` → `visually-hidden-focusable`; personal-info and seller-onboarding-modal dead classes            |
| 5    | `src/features/{messaging,orders,checkout,cart,dashboard}/**` (49)                                                                                                                              | compose-bar, image-preview-strip, order panels' icon buttons; review-step avatar; checkout-flow `.bar` → `sticky-action-bar`; address-step / checkout-flow / hub-activity empties → `EmptyState compact`; `checkout-complete` and `checkout-button` stop importing `button.module.scss` → `Button href`                           |
| 6    | `src/features/{editorial,auth,reviews,addresses,blocks,flags,follows,watchlist}/**` (31) and `src/app/(frontend)/dev/components/{components,hub-showcase,navigation-showcase}.module.scss` (3) | flag-bottom-sheet radios → `RadioButton`; home-hero and shop-highlight CTAs → `Button href`; shop-highlight avatar fallback → `Avatar`; recently-sold-ticker, category-tiles → `scroll-row`; otp-input inline style → `sr-only`; showcase swatch tables → computed style (the new `token-library-showcase.tsx` shows the pattern) |
| 7    | config and docs only                                                                                                                                                                           | delete the baseline file and the deprecated `--transition-basic` / `--transition-color` (last readers: photo-manager, watch-button, stepper), record the SCSS budget, update `placement.md`                                                                                                                                       |

Moved since the audit: nothing left `src/components/**`; the shared pieces above are new files there
(`controls/filter-option-list`, `indicators/spinner`). `src/test-utils/design-tokens.ts` is new: a
test that computes contrast from palette steps uses `withPaletteColors()` so it keeps measuring the
real color after a stylesheet moves to semantic tokens.

## 6. Measuring progress

```sh
node audit-captures/styles/analyze.mjs      # ~1.5s; rewrites the JSON next to it
```

`hardcoded-values.json` lists every literal (file, line, selector, property, class); filter out
`interaction: true` and the classes `allowed`, `owned-by-interaction-system`, `local-stacking`,
`review`. The analyzer is stricter than the lint in one way: it counts any `box-shadow` that is not a
single `var()` (a composition of tokens such as `0 0 0 var(--border-width-strong) var(--border-brand)`
is fine), `1em` boxes and `%` flex bases. The lint is the gate; the analyzer is the census.

Baseline numbers at hand-off (product code, interaction states excluded): 894 actionable literals
across the repo (1,080 before Wave 0), 18 in `src/styles` + `src/components`, all of them
allowlisted compositions; raw-palette reads outside interaction rules: 0 in `src/components`.
