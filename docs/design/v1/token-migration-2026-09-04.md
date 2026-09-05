<!--
Moved here from `.superpowers/sdd/2026-09-04-redesign-phase0-component-layer/0z-token-mapping.md`
on 2026-09-05. The whole `.superpowers/` directory is gitignored (`.gitignore:36`), so the tracked
roadmap that cites this mapping as its evidence was citing a file nobody else could read. This copy
is tracked; the SDD original is a local working file.
-->

# 0z — the authoritative old→new token mapping

**This table is the single source of truth for the migration. Do not map a token per-file or by
name-similarity.** Mapping by name is precisely what produced this bug: the March 2026 sync
(`6a40d0a refactor(tokens): rewrite all foundation variable files to v1 design system`) renamed the
scheme and `e608689` migrated only _some_ consumers. 60 custom properties were still referenced via
`var()` and defined nowhere, across 48 SCSS files. **All 60 were resolved on 2026-09-04 by
`c2faa4b5`; the count is now zero**, and `nessi/no-undefined-custom-properties` fails the build on
the next one. The tables below are the record of how each one was mapped — read them before
reverting any of these choices, not as a list of outstanding work.

## How this mapping was derived — evidence, not judgment

1. **Old values recovered from git**, not guessed: `git show 6a40d0a~1:src/styles/variables/*.scss`.
2. **Spacing and radius map by EXACT VALUE.** Every old t-shirt step has an exact numeric twin in the
   new numeric ramp. No rounding, no interpretation.
3. **Font sizes computed** from the old modular scale (`--font-size-base: 16px`,
   `--font-scale-ratio: 1.2`) and matched to the nearest fixed step.
4. **Colors were measured, not matched positionally.** See the finding below.

## FINDING 1 — the gray ramp and the neutral ramp are OFFSET, so positional mapping is wrong

`--color-gray-N` → `--color-neutral-N` looks obvious and is incorrect below step 600. Measured by
relative luminance:

| Old gray | Value     | Nearest neutral | Positional neutral | Same? |
| -------- | --------- | --------------- | ------------------ | ----- |
| gray-50  | `#f2f2f2` | **neutral-200** | (no neutral-50)    | —     |
| gray-100 | `#e6e6e6` | **neutral-300** | neutral-100        | NO    |
| gray-200 | `#cccccc` | **neutral-400** | neutral-200        | NO    |
| gray-400 | `#999999` | **neutral-500** | neutral-400        | NO    |
| gray-500 | `#808080` | **neutral-600** | neutral-500        | NO    |
| gray-600 | `#666666` | neutral-600     | neutral-600        | yes   |
| gray-800 | `#333333` | neutral-800     | neutral-800        | yes   |

A positional rename would lighten five of the seven grays by one to two steps.

## FINDING 2 — the obvious mapping for secondary text is a WCAG 1.4.3 FAILURE

`--color-gray-600` is used as a **body text color** in `not-found`, `empty-state` and `sort-select`.
Contrast against the page background (`--surface-page` = `--color-surface-300` `#ede0cb`):

| Candidate                     | On page bg | Verdict                                   |
| ----------------------------- | ---------- | ----------------------------------------- |
| `#666` (the old value)        | **4.41**   | fails 4.5 — was already marginal          |
| `--color-neutral-600` (naive) | **3.53**   | **fails** — worse than before             |
| `--color-neutral-700`         | **6.26**   | **passes** — and matches 86 existing uses |

**Secondary text maps to `--color-neutral-700`.** Reviving these tokens must not revive a contrast bug.

## FINDING 3 — `--color-warning-500` fails contrast on every surface

3.06 on the page background, 3.98 on white. Never valid for normal-size text. Both dead warning text
tokens therefore map to `--color-warning-700` (5.90 on page), which is also the dominant existing
convention (10 uses vs 6).

## FINDING 4 — three focus rings currently render iOS BLUE on a forest-green brand

`rgb(var(--color-primary-rgb, 0 122 255) / 15%)` — the var is undefined, so **the fallback wins and
paints `#007aff`**. Same shape for error (`#dc2626`) and success (`#22c55e`). These are not Nessi
colors; they are a generic starter palette. The DS already ships the correct token for this exact
declaration shape, so these become `--shadow-focus-*` rather than a renamed variable.

---

## The mapping

### Spacing — exact value match

| Dead           | px  | New              | px  |
| -------------- | --- | ---------------- | --- |
| `--space-xs`   | 8   | `--spacing-200`  | 8   |
| `--space-sm`   | 12  | `--spacing-300`  | 12  |
| `--space-base` | 16  | `--spacing-400`  | 16  |
| `--space-md`   | 24  | `--spacing-600`  | 24  |
| `--space-lg`   | 32  | `--spacing-700`  | 32  |
| `--space-xl`   | 40  | `--spacing-800`  | 40  |
| `--space-3xl`  | 64  | `--spacing-1000` | 64  |
| `--space-4xl`  | 80  | `--spacing-1100` | 80  |

### Spacing half-steps — snapped to the ramp, NOT added to it

`--spacing-150` (6px), `--spacing-250` (10px) and `--spacing-350` (14px) were never defined in any
version of this codebase. They were invented at the call site. **They are not added.** A ramp of
2·4·6·8·10·12·14·16 is not a ramp, it is a pixel ruler, and the DS ships 2·4·8·12·16·20·24.

| Dead            | Implied px | New             | px  |
| --------------- | ---------- | --------------- | --- |
| `--spacing-150` | 6          | `--spacing-200` | 8   |
| `--spacing-250` | 10         | `--spacing-300` | 12  |
| `--spacing-350` | 14         | `--spacing-400` | 16  |

### Radius — exact value match

| Dead            | px  | New            | px  |
| --------------- | --- | -------------- | --- |
| `--radius-sm`   | 4   | `--radius-100` | 4   |
| `--radius-md`   | 8   | `--radius-300` | 8   |
| `--radius-lg`   | 16  | `--radius-600` | 16  |
| `--radius-full` | 999 | `--radius-800` | 999 |
| `--radius-pill` | 999 | `--radius-800` | 999 |

### Font size — computed from the old modular scale (base 16px, ratio 1.2)

| Dead               | Computed px | New                | px  |
| ------------------ | ----------- | ------------------ | --- |
| `--font-size-2xs`  | 9.26        | `--font-size-100`  | 9   |
| `--font-size-xs`   | 11.11       | `--font-size-300`  | 11  |
| `--font-size-sm`   | 13.33       | `--font-size-500`  | 13  |
| `--font-size-base` | 16          | `--font-size-750`  | 16  |
| `--font-size-lg`   | 23.04       | `--font-size-1100` | 24  |
| `--font-size-xl`   | 27.65       | `--font-size-1300` | 28  |
| `--font-size-2xl`  | 33.18       | `--font-size-1400` | 32  |

### Color — grays, mapped by measured luminance (see Finding 1)

| Dead               | New                   | Note                          |
| ------------------ | --------------------- | ----------------------------- |
| `--color-gray-50`  | `--color-neutral-200` |                               |
| `--color-gray-100` | `--color-neutral-300` |                               |
| `--color-gray-200` | `--color-neutral-400` |                               |
| `--color-gray-400` | `--color-neutral-500` |                               |
| `--color-gray-500` | `--color-neutral-600` |                               |
| `--color-gray-600` | `--color-neutral-700` | **body text — see Finding 2** |
| `--color-gray-800` | `--color-neutral-800` |                               |

### Color — ramp steps that never existed

| Dead                  | New                   | Note                                 |
| --------------------- | --------------------- | ------------------------------------ |
| `--color-neutral-50`  | `--color-neutral-100` | lightest fill                        |
| `--color-neutral-150` | `--color-neutral-200` | matches its own written fallback     |
| `--color-primary-50`  | `--color-primary-100` | tint background                      |
| `--color-success-50`  | `--color-success-100` | tint background                      |
| `--color-warning-50`  | `--color-warning-100` | tint background                      |
| `--color-error-50`    | `--color-error-100`   | tint background                      |
| `--color-error-600`   | `--color-error-500`   | text; 4.97 on page; 50 existing uses |
| `--color-success-600` | `--color-success-500` | background fill                      |
| `--color-warning-600` | `--color-warning-700` | text — **Finding 3**                 |
| `--color-warning-800` | `--color-warning-700` | text — **Finding 3**                 |

### Color — one-offs

| Dead                     | New                   | Note                             |
| ------------------------ | --------------------- | -------------------------------- |
| `--color-primary`        | `--color-primary-500` | exact value `#1e4a40`            |
| `--color-primary-dark`   | `--color-primary-600` | old `#122b25`                    |
| `--color-dark`           | `--color-neutral-900` | old `#252422`, used as body text |
| `--color-text-secondary` | `--color-neutral-700` | Finding 2                        |
| `--color-brand-600`      | `--color-primary-500` |                                  |
| `--color-primary-400est` | `--color-primary-100` | **the typo** — see below         |

**The typo.** `var(--color-primary-400est, …)` in `step-intent`, `step-seller-type` and
`seller-onboarding-modal` is a find/replace of `--color-forest` that left `est` behind. It is the
background of a _selected_ card whose border and icon are `--color-primary-500`. The literal repair
(`--color-primary-400`, `#3d8c75`) would put a `#1e4a40` icon on it at 2.2:1 and fail. The tint step
`--color-primary-100` reads as "selected", matches the DS tint convention, and gives the icon 7.89:1.

### Structural — not a rename

| Dead                                              | Becomes                                        |
| ------------------------------------------------- | ---------------------------------------------- |
| `0 0 0 3px rgb(var(--color-primary-rgb …) / 15%)` | `var(--shadow-focus-primary)`                  |
| `0 0 0 3px rgb(var(--color-error-rgb …) / 15%)`   | `var(--shadow-focus-error)`                    |
| `0 0 0 3px rgb(var(--color-success-rgb …) / 15%)` | `var(--shadow-focus-success)` — **new token**  |
| `<prop> var(--transition-fast)`                   | `<prop> var(--duration-200) var(--easing-out)` |
| `var(--shadow-lg, var(--shadow-400))`             | `var(--shadow-400)`                            |
| `--font-family-primary`                           | `--font-family-sans`                           |
| `--font-family-mono`                              | **new token** — genuinely missing              |

### Tokens ADDED by this work (only two, each justified)

- `--shadow-focus-success` — the DS ships focus-primary/accent/error; success was the missing member of
  a set that already exists. Built to the same recipe: `0 0 0 3px rgb(26 107 67 / 22%)`.
- `--font-family-mono` — referenced with a bare `monospace` fallback for an invite-token display.
  Without a token the alternative is a raw value, which the program forbids.

### NOT dead — dynamically set, correctly excluded from the migration

`--max-collapsed-lines` (set inline at
`src/features/listings/components/expandable-section/index.tsx:47`) and `--font-dm-sans` /
`--font-dm-serif` (injected by `next/font` at `src/app/(frontend)/layout.tsx:14` and `:21`) are
invisible to a source scan, so they MUST be allow-listed in the lint rule or it will fail the build
on correct code. `.stylelintrc.json:18` does exactly that.

**Two names on this list were reversed later the same day.** `--condition-badge-bg` and
`--condition-badge-text` were allow-listed here because `condition-badge/index.tsx` set them inline
from a JS tier map. `3759cd16` moved the tier colors into `condition-badge.module.scss:98-143`; the
TSX carries no `style=` prop at all now, so the rule resolves them like any other local declaration.
They were dropped from the allow-list and must not be re-added.

`--x` is the fourth name still in the allow-list and nothing under `src/` references it. The claim
that `sparkline` set it inline was wrong — that component styles its SVG with `fill` and `stroke`
(`src/features/dashboard/components/sparkline/index.tsx:50`). Harmless, but it is dead weight.
