<!--
Rescued on 2026-09-05 from `.superpowers/sdd/2026-09-02-redesign-sp1-navigation-shell/phase0-live-ds-structural-diff.md`.
The whole `.superpowers/` directory is gitignored (`.gitignore:36`), so this document — which the
program spec cites as evidence — was unreadable by every other developer.

WHY THIS FILE MATTERS MORE THAN ITS DATE SUGGESTS: it is the only verbatim record of the live design
system in this repository. Both `metadata.json` files name their source as
`https://0m34aamgen-7200.hosted.obvious.ai/design-system.html`, which no longer resolves. Where this
file and `extraction.md` disagree, THIS file wins: extraction.md is a prose paraphrase, and the
program has already recorded that the paraphrase caused the navigation to be built inverted.
-->

# Phase 0 — Live DS ↔ Codebase Structural Diff

**Date:** 2026-09-04
**Source of truth:** https://folio.obvious.ai/obvious/nessi-design-system (fetched live, HTTP 200, 70,762 bytes)
**Purpose:** Diff the _real_ CSS and markup of the live design system against our React components, so Phase 0
rebuilds against the DS rather than against `docs/design/v1/components/extraction.md` — the prose that produced
the navigation inversion.

---

## 0. Evidence obtained — and its limits

**I did obtain the real thing.** The live DS page carries its entire stylesheet inline in a single `<style>`
block (20,833 bytes) and its full component markup in the body (48,248 bytes). No external stylesheet, no
client-side rendering. Every CSS declaration and every nesting relationship quoted below is copied verbatim from
that fetch, not inferred.

- **78 `n-*` classes defined** in CSS — exactly the number the task predicted.
- **78 `n-*` classes used** in markup. The two sets differ by one on each side: `.n-phone-content` is defined but
  never used; `n-btab-badge` is used but has **no CSS rule at all** (it is styled entirely by inline attributes
  in the demo).
- **25 `--n-*` custom properties**: 18 color, 4 radius, 3 shadow. Nothing else.

**Three limits you must carry forward:**

1. **The published page is a showcase, not the whole DS.** The DS's own closing copy says
   _"238 tokens. 237 components."_ We can see 78 classes and 25 tokens. The other ~159 classes are **not
   obtainable from this URL**. Everything in this report is sound; it is not exhaustive.
2. **Version skew.** The live page footer reads **"Nessi Design System v2.1 · March 2026"**. Our extraction is
   labeled `designSystemVersion: "v2.0"` and was taken from
   `https://0m34aamgen-7200.hosted.obvious.ai/design-system.html` — a temporary preview host that **now returns
   HTTP 503**. The prose in `docs/design/v1/` cannot be re-verified against its own source; it can only be
   checked against v2.1, which is what this report does.
3. **The DS contradicts itself in two places**, and I flag both rather than picking a winner. Its normative prose
   and its demo CSS disagree about the bottom nav and the Sell FAB. Where the demo is rendered inside the 340px
   `.n-phone-chrome` mock, the CSS is shaped by the mock and the prose is the better authority. I say so
   explicitly at each point instead of quietly choosing.

### What the token audit actually shows

The claim "the tokens survived the extraction perfectly" is **true for color, radius and shadow, and false for
heights.**

Exact matches, live DS → `src/styles/variables/` (verified):

| Live DS                      | Value               | Ours                       | Value               |
| ---------------------------- | ------------------- | -------------------------- | ------------------- |
| `--n-green-500`              | `#1E4A40`           | `--color-primary-500`      | `#1e4a40`           |
| `--n-orange-500`             | `#E27739`           | `--color-accent-500`       | `#e27739`           |
| `--n-surface-page`           | `#EDE0CB`           | `--color-surface-300`      | `#ede0cb`           |
| `--n-surface-raised`         | `#F5EDDF`           | `--color-surface-200`      | `#f5eddf`           |
| `--n-surface-overlay`        | `#FAF7F2`           | `--color-surface-100`      | `#faf7f2`           |
| `--n-radius-300/400/500/800` | 8 / 10 / 12 / 999px | `--radius-300/400/500/800` | 8 / 10 / 12 / 999px |
| `--n-shadow-200/300/sell`    | (3 values)          | `--shadow-200/300/sell`    | identical           |

**But the live DS defines no height tokens whatsoever.** There is no `--n-height-*`. Meanwhile
`docs/design/v1/extraction.md` (lines 551–576) presents a full height family in a _"DS name → our name"_ mapping
table — `--h-btn-lg → --height-btn-lg`, 52px; `--h-input → --height-input`, 48px — implying a provenance that
does not exist. Those numbers were then written into `src/styles/variables/heights.scss`, one of them with a
comment citing the lossy document as its authority:

```scss
--height-nav-bottom: 64px; // DS: "Bottom Tab Bar ... 64px height" (docs/design/v1/components/extraction.md)
```

Against the live DS's actual component CSS:

| Our token           | Our value | Live DS actual                      | Verdict                    |
| ------------------- | --------- | ----------------------------------- | -------------------------- |
| `--height-btn-lg`   | 52px      | `.n-btn-lg { height:48px }`         | wrong                      |
| `--height-btn-md`   | 44px      | `.n-btn { height:40px }`            | wrong                      |
| `--height-btn-sm`   | 36px      | `.n-btn-sm { height:32px }`         | wrong                      |
| `--height-btn-xs`   | 28px      | _(no DS equivalent)_                | invented                   |
| `--height-input`    | 48px      | `.n-input { height:40px }`          | wrong                      |
| `--height-input-sm` | 40px      | _(no DS equivalent)_                | invented                   |
| `--size-fab`        | 48px      | `.n-sell-fab { width/height:52px }` | see §1.5 — prose says 48px |

The two extraction documents also disagree with **each other**: `docs/design/v1/extraction.md:552` says
`--height-nav-bottom: 60px`; `docs/design/v1/components/extraction.md` says "64px height". Our code took 64px.
The live DS sets no height on `.n-bnav` at all — it is padding-derived (`padding:10px 0 14px`).

> **Phase 0 consequence:** the height token family is not a DS artifact. It is prose output. Six of seven values
> are contradicted or unsupported by the live DS. Do not treat `heights.scss` as ground truth.
> Mitigating fact: Button and Input **do not currently consume these tokens** (both derive height from padding),
> so the damage is latent rather than shipped — but a Phase 0 rebuild that "correctly" adopts them would ship it.

---

## 1. STRUCTURAL findings

These are the expensive ones. A token pass will never fix them, and each is a trap Phase 0 walks into if it
builds from the prose.

### 1.1 The "never white" non-negotiable — violated in 78 stylesheets _(system-wide)_

The DS states this as its first design law, twice:

> _"The page is parchment. Surfaces float above it — **never white, never chrome**. Every panel, card, and sheet
> is a different layer of the same warm earth."_

> _"Every surface uses a token … The toggle knob is the one deliberate exception."_

This is enforced in the live CSS. Every DS surface resolves to a parchment layer — `.n-sc` and `.n-ct-t` use
`--n-surface-raised` (#F5EDDF), `.n-pc` uses `--n-surface-page` (#EDE0CB), `.n-input` uses `--n-surface-overlay`
(#FAF7F2), `.n-offer-b` uses `--n-sand-200`. The only literal `#fff` fills in the entire DS are on **green or
orange grounds** (button text, toast text, avatar initials, `.n-sell-fab` icon) plus the one sanctioned
exception, `.n-toggle .knob`.

**We ship `background: var(--color-white)` (`#fff`) in 78 module stylesheets**, including the components Phase 0
is about to rebuild: `fee-calculator`, `offer-bubble`, `trust-stat-row`, `collapsible-card`,
`condition-selector`, `condition-badge` (popover), `toggle`, `listing-row`, `filter-panel`, the whole
create-wizard, and every shop-settings section.

This is the single highest-leverage finding in the report. It is not a color-value drift — it is the DS's stated
identity ("field journal, not a SaaS dashboard") inverted across the app. It also cannot be fixed per-component
during Phase 0 without a decision, because `--color-white` is a legitimate token used correctly for _text_ on
dark grounds. **The fix is a surface-token audit, not a find-and-replace.**

### 1.2 The top nav is still one row — the original error is only half-corrected

The live DS composes the top of the app as **two stacked sibling rows**:

```html
<div class="n-topnav">
  <!-- row 1: GREEN, 56px -->
  <span class="n-wordmark">Nessi</span>
  <div class="n-nav-icons">
    <div class="n-nav-icon">
      <svg><!-- search --></svg>
    </div>
    <div class="n-nav-icon">
      <svg><!-- account --></svg>
      <div
        style="…width:7px;height:7px;border-radius:50%;background:#E27739;border:1.5px solid #1E4A40"
      ></div>
    </div>
  </div>
</div>
<div style="padding:0.75rem 1rem; background:#EDE0CB">
  <!-- row 2: PARCHMENT, sibling -->
  <div style="background:#E3D1B4; border-radius:999px; padding:0.5rem 0.875rem; display:flex; …">
    <svg><!-- search --></svg>
    <span>Search gear, brands, sellers…</span>
  </div>
</div>
```

```css
.n-topnav {
  background: var(--n-green-500);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 1rem;
  height: 56px;
}
.n-wordmark {
  font-family: 'DM Serif Display', Georgia, serif;
  font-size: 1.375rem;
  color: #fff;
}
.n-nav-icons {
  display: flex;
  gap: 8px;
}
.n-nav-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}
```

SP1 corrected the _color_ half of the original error — `.mobileBrand { background: var(--surface-nav) }` is
correctly green. **The second row was never added.** `src/components/navigation/top-bar/index.tsx` renders:

```
<header> → <div class="brandRow">  [brandSlot] [primaryNav] [actions ← search icon lives here]
         → <div class="detailRow"> (conditional)
```

`top-bar.module.scss` has no `searchRow` class; the only rows are `.brandRow` and `.detailRow`. Search is an
icon-toggle inside the green row (`SiteSearch` — _"one icon-toggle component at every breakpoint"_), not a
persistent parchment row carrying a filled search pill.

**This is the same structural error the task exists to catch, still live in the shipped nav shell.** The DS
shows search as always-visible, always-parchment, below the green bar. We show it as a green-on-green icon that
must be tapped. `--height-nav-top: 56px` matches; the row count does not.

_(Note: a `search-pill` component already exists at `src/features/shell/components/search-pill/` — the piece
exists, the second row that should host it does not.)_

### 1.3 Condition Track — we have a radio list where the DS has a progress track

The DS's `n-ct-*` is a **horizontal progress visualization**, and its DOM order is not what the prose implies:

```html
<div class="n-ct-wrap">
  <div class="n-ct-line"><div class="n-ct-fill" style="width:62%"></div></div>
  <!-- 1. the bar -->
  <div class="n-ct-tier">
    <!-- 2. dot row BELOW it -->
    <div class="n-ct-t on"></div>
    <div class="n-ct-t on"></div>
    <div class="n-ct-t on"></div>
    <div class="n-ct-t on"></div>
    <div class="n-ct-t"></div>
    <div class="n-ct-t"></div>
  </div>
  <div class="n-ct-lbl">Very Good — Tier 4 of 6</div>
  <!-- 3. label -->
</div>
```

```css
.n-ct-line {
  height: 4px;
  background: var(--n-sand-500);
  border-radius: 2px;
  margin-bottom: 8px;
  position: relative;
}
.n-ct-fill {
  position: absolute;
  left: 0;
  top: 0;
  height: 100%;
  background: var(--n-green-500);
  border-radius: 2px;
}
.n-ct-tier {
  display: flex;
  gap: 0;
  justify-content: space-between;
  margin-bottom: 6px;
}
.n-ct-t {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid var(--n-sand-500);
  background: var(--n-surface-raised);
}
.n-ct-t.on {
  border-color: var(--n-green-500);
  background: var(--n-green-500);
}
.n-ct-lbl {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--n-green-500);
}
```

The dots are a **separate row beneath the bar**, not markers sitting on it — anyone building from the prose
("Track: 2px line … Dot states: Past, Current, Future") will build dots-on-a-line and be wrong.

**Ours is not a track at all.** `src/features/listings/components/condition-selector/condition-selector.module.scss`
is a bordered **vertical list of radio rows**:

```scss
.tierList {
  border: 1px solid var(--color-neutral-300);
  border-radius: var(--radius-100);
  overflow: hidden;
}
.tierRow {
  display: flex;
  align-items: flex-start;
  gap: var(--spacing-300);
  padding: var(--spacing-300);
  min-height: 44px;
  border-bottom: 1px solid var(--color-neutral-200);
  background-color: var(--color-white);
}
.tierRowSelected {
  border-left: 4px solid var(--color-primary-500);
  background-color: rgb(30 74 64 / 8%);
}
```

Different composition, different axis, different affordance. There is **no display-mode condition track anywhere**
— the DS's expanded-on-listing-detail track has no implementation. This is genuinely greenfield, and the prose
would have led it astray on three counts (2px vs 4px line, orange vs green fill, dots-on-line vs dots-below).

### 1.4 Product card — the DS card has no box; ours has a hover shadow and 16px chrome

DS non-negotiable, stated explicitly:

> _"Product cards have **no white box**. The image is the card. Metadata floats on parchment beneath. Condition
> badge overlays the photo corner."_

The CSS enforces it exactly:

```css
.n-pc { border-radius:var(--n-radius-400); overflow:hidden; background:var(--n-surface-page); }
.n-cp { aspect-ratio:1; background:var(--n-sand-400); position:relative; …
        border-radius:var(--n-radius-400) var(--n-radius-400) 0 0; }
.n-cb { padding:0.75rem; }
```

`.n-pc` has **no border, no shadow, and a background identical to the page** (`--n-surface-page` = #EDE0CB is the
page ground). The card is literally invisible; the photo is the object. Note `.n-cp` rounds **only its top two
corners**, because it is flush to the card edge — there is no padding between photo and card.

Ours (`src/features/listings/components/listing-card/listing-card.module.scss`):

```scss
.card {
  padding: var(--spacing-300);
  border-radius: var(--radius-600);
  gap: var(--spacing-400);
  box-shadow: 0 0 0 0 transparent;
}
.card:hover,
.card:focus,
.card:active {
  box-shadow: var(--shadow-500);
}
.carousel {
  height: 224px;
  border-radius: var(--radius-300);
  overflow: hidden;
}
```

Structurally different in three ways: (a) the card has **12px of padding**, so the photo is inset rather than
flush — which is why `.carousel` needs all four corners rounded at 8px where the DS rounds two at 10px;
(b) the card grows a **`--shadow-500` on hover**, lifting a surface the DS says should not read as a box;
(c) the photo is a **fixed 224px height**, not `aspect-ratio: 1`, so the card's proportions drift with column
width instead of staying square.

Content order matches the DS (price → title → seller), but ours renders **title → price**, and inserts a
`<Reviews count={0} average={0} />` with hard-coded zeros where the DS has a seller line. Ours also has **no
seller line at all** — see §2.6.

### 1.5 Bottom nav and Sell FAB — where the DS contradicts itself, and what that means for SP1

**I am flagging this rather than resolving it, because the evidence genuinely conflicts.**

The demo CSS shows an **edge-to-edge anchored bar**:

```css
.n-bnav {
  background: rgba(237, 224, 203, 0.92);
  backdrop-filter: blur(20px);
  border-top: 1px solid var(--n-sand-500);
  border-radius: 0 0 16px 16px;
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 10px 0 14px;
}
```

Full-width, **top border only**, no shadow, no `max-width`, square top corners. But the DS's own normative prose
says the opposite:

> _"The bottom bar is a **floating parchment glass pill**: Home · Browse · Sell (FAB) · Inbox · Saved."_

**The prose wins here, and our implementation is correct.** `.n-bnav` is rendered inside `.n-phone-chrome`
(`max-width:340px; border-radius:16px; overflow:hidden`) — a mock phone frame. Inside a 340px mock, a floating
pill would have nowhere to float, and the `border-radius:0 0 16px 16px` is simply matching the mock's own bottom
corners. The CSS is an artifact of the mock, not a spec. Our shipped
`src/components/navigation/bottom-tab-bar/bottom-tab-bar.module.scss` — `position:fixed`, centered,
`max-width: var(--width-pill-max)`, `border-radius: var(--radius-800)`, `box-shadow: var(--shadow-300)` — matches
the prose. **No change needed.** I note it because a future reader diffing `.n-bnav` naively would "fix" a
correct component into a wrong one.

Two real drifts survive that reasoning:

- **Alpha.** Ours is `--surface-nav-pill: rgb(237 224 203 / 82%)`, with a comment citing 82%. The live CSS says
  **`0.92`**. The 82% came from the prose. _(VALUE DRIFT)_
- **`saturate(1.4)`.** We apply `backdrop-filter: blur(…) saturate(1.4)`; the live DS applies `blur(20px)` only.
  Ours came from the prose. _(WE HAVE MORE — harmless, keep.)_

**The Sell FAB is a genuine finding.** Both DS sources agree the FAB is **raised**:

- Prose: _"The Sell FAB is 48px burnt orange, **floats 8px above the nav baseline**, has no label."_
- CSS: `.n-sell-fab { width:52px; height:52px; …; margin-bottom:10px; }` — `margin-bottom` lifts it.

Our `sell-fab.module.scss` deliberately **removed the lift**, and its comment explains the reasoning while
citing the prose as its authority:

```scss
// Vertically centred in the pill: 64px bar − 48px FAB leaves 8px above and below.
// … The DS calls for a 64px bar and only a slight raise ("48px orange circle, +6px above baseline"), so the
// old lift was compounding a wrong bar height with an over-large offset. Centred is the balanced reading;
```

The reasoning is sound about the _old_ offset, but the conclusion contradicts both DS sources: the FAB is
supposed to sit proud of the bar. This is the one place where a code comment's stated DS justification is
directly refuted by the live DS. _(STRUCTURAL — the FAB's relationship to the bar, not its size.)_
Size itself is a coin-flip: prose says 48px (matching our `--size-fab`), CSS says 52px. Prose is the safer read.

---

## 2. Per-component diff

Values are quoted from the live DS CSS and from our `.module.scss` files. Bucket tags: **[S]** structural,
**[V]** variant gap, **[D]** value drift, **[+]** we have more.

### 2.1 Button — `src/components/controls/button/`

```css
.n-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 1.25rem;
  height: 40px;
  border-radius: var(--n-radius-800);
  font-family: 'DM Sans', …;
  font-size: 0.875rem;
  font-weight: 500;
  border: none;
  cursor: pointer;
  text-decoration: none;
  white-space: nowrap;
  transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);
}
.n-btn-primary {
  background: var(--n-green-500);
  color: #fff;
}
.n-btn-primary:hover {
  background: #163831;
}
.n-btn-orange {
  background: var(--n-orange-500);
  color: #fff;
}
.n-btn-orange:hover {
  background: #cc6830;
}
.n-btn-ghost {
  background: transparent;
  color: var(--n-green-500);
  border: 1.5px solid var(--n-green-500);
}
.n-btn-ghost:hover {
  background: var(--n-green-100);
}
.n-btn-sm {
  height: 32px;
  padding: 0 1rem;
  font-size: 0.8125rem;
}
.n-btn-lg {
  height: 48px;
  padding: 0 1.5rem;
  font-size: 1rem;
}
.n-btn-disabled {
  opacity: 0.38;
  pointer-events: none;
}
```

| Aspect                       | Live DS                                           | Ours                                                                                      | Bucket  |
| ---------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------- |
| **Shape**                    | `border-radius: 999px` — a **pill**, always       | `border-radius: var(--radius-300)` = **8px rectangle**; pill only via opt-in `round` prop | **[S]** |
| Height                       | 40 / 32 / 48px, explicit                          | none — padding-derived (`12px 24px`)                                                      | **[S]** |
| Size API                     | 3 sizes (`-sm`, base, `-lg`)                      | **no `size` prop at all**                                                                 | **[V]** |
| Border                       | `none` on filled; `1.5px` on ghost only           | **`2px solid` on every variant**, including filled                                        | **[D]** |
| Font size                    | 14px / 13px / 16px                                | 15px flat                                                                                 | **[D]** |
| Font weight                  | `500`                                             | not declared (inherits)                                                                   | **[D]** |
| Ghost variant                | `.n-btn-ghost` — transparent + green 1.5px border | `outline` **boolean modifier**, not a variant                                             | **[S]** |
| Disabled                     | `opacity:0.38; pointer-events:none`               | recolors bg/border to `--color-neutral-500`                                               | **[D]** |
| Variants                     | primary, orange, ghost                            | primary, secondary, dark, light, danger + `outline`/`round`/`fullWidth`                   | **[+]** |
| Loading / icon / `aria-busy` | absent from DS                                    | `loading`, `loader`, `icon`, `iconPosition`                                               | **[+]** |

**The headline is the shape.** Every DS button is a 999px pill; every button we ship is an 8px rectangle. The
prose is the reason — it lists `--radius-400` (10px) under Buttons and never mentions `--radius-800`. A Phase 0
rebuild that follows the prose keeps the rectangle and misses the single most recognizable property of the
component. Our `round` prop already produces the right shape; it is opt-in where it should be the default.

Also note the prose's button sizes (52/44/36/28) match **nothing** in the live DS (48/40/32).

**Keep (owner ruling — DS omits, we ship):** `danger`, `dark`, `light`, loading state, icon slots, `fullWidth`.
The DS defines no danger button, yet the prose's own offer UI calls for "Decline (ghost-danger sm)" — the DS
omits a variant its own patterns need. Ours wins.

**Two hygiene notes:** the variant prop is named **`style`**, shadowing the DOM `style` attribute; and `.base` is
never applied by the TSX (variants `@extend` it), so the rendered class list has no `base` class and carries stray
whitespace from a multi-line template literal.

### 2.2 Pill — `src/components/indicators/pill/` + `condition-badge/`

```css
.n-pill {
  display: inline-flex;
  align-items: center;
  padding: 0 10px;
  height: 22px;
  border-radius: var(--n-radius-800);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  white-space: nowrap;
}
.n-pill-new {
  background: #f5eddf;
  color: var(--n-neutral-900);
  border: 1.5px solid var(--n-sand-500);
}
.n-pill-verygood {
  background: #d6e9e4;
  color: var(--n-green-500);
}
.n-pill-good {
  background: #ede0cb;
  color: var(--n-sand-900);
}
.n-pill-fair {
  background: var(--n-orange-100);
  color: var(--n-orange-500);
}
.n-pill-shop {
  background: var(--n-green-500);
  color: #fff;
}
.n-pill-tag {
  background: var(--n-sand-300);
  color: var(--n-sand-900);
  border: 1px solid var(--n-sand-500);
}
.n-pill-active {
  background: var(--n-green-100);
  color: var(--n-green-500);
  border: 1.5px solid var(--n-green-300);
}
```

| Aspect      | Live DS                                      | Ours (`Pill`)                                                               | Bucket               |
| ----------- | -------------------------------------------- | --------------------------------------------------------------------------- | -------------------- |
| **Shape**   | `border-radius: 999px`                       | `--radius-100` = **4px** — not pill-shaped                                  | **[S]**              |
| **Element** | `span`, `inline-flex`                        | **`<div>` wrapping a `<p>`** — block-level, cannot sit inline in a sentence | **[S]**              |
| Height      | `22px` fixed                                 | none; `4px 12px` padding                                                    | **[D]**              |
| Case        | `text-transform: uppercase`                  | not declared                                                                | **[D]**              |
| Tracking    | `letter-spacing: 0.05em`                     | not declared                                                                | **[D]**              |
| Font        | 11px / 600                                   | 13px, weight not declared                                                   | **[D]**              |
| Text color  | per-variant (5 of 7 use **dark** text)       | `--color-white` hard-coded on **all** variants                              | **[S]**              |
| Variants    | new, verygood, good, fair, shop, tag, active | primary, secondary, error, success, warning, default                        | **[V]** — no overlap |

Our Pill and the DS pill share no variant names and no shape. The DS pill is a **tinted chip with dark text**
(only `-shop` is a solid fill with white text); ours is a **solid fill with white text, always**. That is a
structural inversion of the treatment, not a palette gap.

`ConditionBadge` is closer in spirit but also diverges: `--radius-100` (4px, not pill), no `text-transform`, no
`letter-spacing`, and its colors come from **data** (`CONDITION_TIERS` injected as inline
`--condition-badge-bg`/`--condition-badge-text` custom props) rather than from variant classes. Its six tier
colors (`#1b7340`, `#0e7c6b`, `#456b7a`, `#8a6d00`, `#b35900`, …) with `#ffffff` text are **entirely unrelated**
to the DS's four condition pills. **[S]**

**Two prose traps here.** The prose says _"SHOP Pill: **Orange** fill, white text."_ The live DS says
`.n-pill-shop { background:var(--n-green-500) }` — **green**. And the prose says condition "New" is `green-500`;
the live `.n-pill-new` is a **parchment chip with a sand border and near-black text**. Both are direct
contradictions.

`ConditionBadge` ships a tooltip popover with arrow, and a `min-height: 44px` touch target on mobile — neither is
in the DS. **[+]** Keep.

### 2.3 Inline Banner + Toast — `src/components/indicators/inline-banner/`, `.../toast/`

```css
.n-banner {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  border-radius: var(--n-radius-400);
  font-size: 0.875rem;
}
.n-banner-success {
  background: #d4edda;
  color: var(--n-success-500);
  border: 1px solid #a8d9bc;
}
.n-banner-warning {
  background: #fef3dc;
  color: var(--n-warning-500);
  border: 1px solid #f5d08a;
}
.n-banner-error {
  background: #fde8e8;
  color: var(--n-error-500);
  border: 1px solid #f5b5b5;
}

.n-toast {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.625rem 1rem;
  border-radius: var(--n-radius-800);
  font-size: 0.875rem;
  font-weight: 500;
  box-shadow: var(--n-shadow-300);
}
.n-toast-success {
  background: var(--n-green-500);
  color: #fff;
}
.n-toast-error {
  background: #b91c1c;
  color: #fff;
}
.n-toast-info {
  background: var(--n-neutral-900);
  color: #fff;
}
```

**The DS draws a hard line between the two, and we have erased it. [S]** A DS banner is a _pastel-tinted
rectangle_ (10px radius, 1px border, colored text on a light ground). A DS toast is a _solid-filled pill_ (999px
radius, white text on green/red/near-black, drop shadow). They are visually opposite by design — banner is
ambient, toast is an interruption.

Our Toast is styled as a **banner**: `border-radius: var(--radius-600)` (16px rectangle), `background:
var(--color-success-100)` with `border: 1px solid var(--color-success-200)` and dark `--color-success-700` text.
It is a tinted rectangle with a border — the banner treatment, at toast scale. Rebuilding it as a solid pill is
the single change that separates the two components again.

|                  | Live DS                  | Ours                                | Bucket  |
| ---------------- | ------------------------ | ----------------------------------- | ------- |
| Banner radius    | `--n-radius-400` (10px)  | `--radius-300` (8px)                | **[D]** |
| Banner padding   | `0.75rem 1rem` (12/16px) | `12px 16px`                         | ✓ match |
| Banner font      | 14px, single text run    | 13px title + 12px description       | **[+]** |
| Banner `-info`   | **absent**               | `.info` present                     | **[+]** |
| Toast shape      | 999px pill, solid fill   | 16px rect, tinted + border          | **[S]** |
| Toast `-info`    | present (`neutral-900`)  | **absent** — only `success`/`error` | **[V]** |
| Toast `-warning` | absent                   | absent                              | —       |

Our banner splits content into `title` / `description` / `action` and wires `role="alert"`/`aria-live`; the DS
banner is a single text run with a leading glyph. **[+]** Keep — but note the DS's 14px single-run reads
noticeably lighter than our 13px-bold-title + 12px-body stack.

**Un-tokenized values to watch:** the DS's three banner variants use **six raw hexes** (`#D4EDDA`, `#A8D9BC`,
`#FEF3DC`, `#F5D08A`, `#FDE8E8`, `#F5B5B5`) that exist in no `--n-*` token. Our `--color-{success,warning,error}-{100,200}`
tokens fill that gap correctly — this is a place where **we are more disciplined than the DS**. **[+]**

Our Toast provider holds **a single toast** in state; a new `showToast` replaces the previous. Not a DS concern,
but worth a ticket if Phase 0 touches it.

### 2.4 Form layer — `src/components/controls/{input,text-area,select,radio-button,checkbox,toggle}/`

```css
.n-input {
  width: 100%;
  padding: 0 0.875rem;
  height: 40px;
  border-radius: var(--n-radius-300);
  border: 1.5px solid var(--n-sand-500);
  background: var(--n-surface-overlay);
  font-size: 0.9375rem;
  color: var(--n-neutral-900);
  outline: none;
}
.n-input:focus {
  border-color: var(--n-green-500);
  box-shadow: 0 0 0 3px rgba(30, 74, 64, 0.2);
}
.n-lbl {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--n-neutral-900);
  margin-bottom: 0.4rem;
  display: block;
}
.n-fg {
  margin-bottom: 1rem;
}
.n-toggle {
  width: 44px;
  height: 24px;
  border-radius: 12px;
  background: var(--n-sand-500);
  position: relative;
  cursor: pointer;
  transition: background 0.2s;
  display: inline-block;
}
.n-toggle.on {
  background: var(--n-green-500);
}
.n-toggle .knob {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  position: absolute;
  top: 3px;
  left: 3px;
  transition: transform 0.2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}
.n-toggle.on .knob {
  transform: translateX(20px);
}
```

**`n-fg` is the answer to "find the form layer": it is one declaration — `margin-bottom:1rem`.** The DS's form
group is a bare spacing wrapper. `n-lbl` is a sibling `<label>`, `n-input` a sibling `<input>` — flat, three
elements, no container:

```html
<div class="n-fg">
  <label class="n-lbl">Item title</label>
  <input class="n-input" placeholder="e.g. Shimano Stradic FL 2500…" />
</div>
```

**Ours nests one level deeper. [S]** `Input` renders `div.wrapper > (label.label + div.container > input.input)`
— the border and radius live on `.container`, a wrapper the DS does not have, because we host icons and a
password-visibility toggle inside the field. That extra element is _justified_ by our richer feature set, but it
means DS input CSS cannot be lifted onto our markup directly. Phase 0 should keep `.container` and port the DS
values onto it, not flatten to match.

|            | Live DS                                       | Ours (`Input`)                                    | Bucket  |
| ---------- | --------------------------------------------- | ------------------------------------------------- | ------- |
| Height     | **40px**                                      | none — `12px 16px` padding                        | **[D]** |
| Radius     | `--n-radius-300` (8px)                        | `--radius-300` (8px)                              | ✓ match |
| Border     | `1.5px solid var(--n-sand-500)`               | `1px solid var(--color-neutral-900)` — near-black | **[D]** |
| Background | `--n-surface-overlay` (#FAF7F2)               | not declared (transparent)                        | **[D]** |
| Font       | 15px                                          | 15px                                              | ✓ match |
| Focus      | green border + `0 0 0 3px rgba(30,74,64,0.2)` | green border + `outline: 2px solid`               | **[D]** |
| Label      | 12px / 600 / `0.04em` tracking                | 15px, **no weight**, no tracking                  | **[D]** |

The border is the visible one: the DS field is a soft 1.5px sand outline on a warm off-white ground; ours is a
1px near-black outline on transparent. Ours reads as a wireframe, the DS as a field journal.

**Prose contradiction:** the prose specifies _"48px height, `--radius-400` (10px), 1px `--c-border`"_ — wrong on
**three of three**. Live is 40px / 8px / 1.5px. Those numbers are what produced `--height-input: 48px`.

**Toggle** — closest match in the whole inventory, but scaled up:

|             | DS                                       | Ours                                                                                    | Bucket  |
| ----------- | ---------------------------------------- | --------------------------------------------------------------------------------------- | ------- |
| Track       | 44×24, radius 12px                       | **52×30**, `--radius-800`                                                               | **[D]** |
| Knob        | 18px, `top/left:3px`, `translateX(20px)` | 24px, `top/left:3px`, `translateX(22px)`                                                | **[D]** |
| On state    | `background: var(--n-green-500)` flat    | **`linear-gradient(135deg, …)`** — the only gradient in our system, and the DS has none | **[S]** |
| Knob shadow | `0 1px 3px rgba(0,0,0,0.2)`              | `var(--shadow-200)`                                                                     | **[D]** |

The DS toggle is 44×24 — matching the prose for once. Ours is 52×30 and still **below the 44px
`--min-touch-target`**; the DS is too. Neither is accessible; keep our `min-height` discipline if Phase 0 rebuilds it.

**Three broken controls, unrelated to the DS but blocking for Phase 0.** `text-area`, `select`, and
`radio-button` **never import their `.module.scss`**. They emit bare unhashed strings (`"textarea"`,
`"selectWrapper"`, `"radioOptions"`) with no matching global rules, so all three render with **browser-default
styling** today. Their orphaned stylesheets are also the only fully un-tokenized files in the codebase
(`#d1d5db`, `#3b82f6`, `#f9fafb`, `10px`, `16px`). Redesigning these is not a restyle — it is a repair. Flag as
Phase 0 blockers.

### 2.5 Tabs and Accordion — Tabs **exists** (the brief is out of date); Accordion is split in two

```css
.n-tabs {
  display: flex;
  border-bottom: 2px solid var(--n-sand-500);
  margin-bottom: 1.25rem;
}
.n-tab {
  padding: 0.625rem 1.125rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--n-sand-800);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  transition: all 0.18s;
}
.n-tab.active {
  color: var(--n-green-500);
  border-bottom-color: var(--n-green-500);
}

.n-acc-item {
  border-bottom: 1px solid var(--n-sand-500);
}
.n-acc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.875rem 0;
  cursor: pointer;
}
.n-acc-title {
  font-size: 0.9375rem;
  font-weight: 500;
  color: var(--n-neutral-900);
}
.n-acc-chev {
  font-size: 1rem;
  color: var(--n-sand-800);
  transition: transform 0.2s;
}
.n-acc-body {
  padding: 0 0 1rem;
  font-size: 0.875rem;
  color: var(--n-sand-800);
}
```

**Correction to the task brief: Tabs is not greenfield.** `src/components/controls/tabs/` exists and is a close
structural match — same `margin-bottom:-2px` overlap trick, same 2px underline, same transparent-border-on-inactive
pattern. Differences are small:

|                | DS                            | Ours                                 | Bucket  |
| -------------- | ----------------------------- | ------------------------------------ | ------- |
| Padding        | `0.625rem 1.125rem` (10/18px) | `8px 16px`                           | **[D]** |
| Rail color     | `--n-sand-500` (#D9CCBA)      | `--color-neutral-300`                | **[D]** |
| Active weight  | **unchanged** (stays 500)     | bumps to **600**                     | **[D]** |
| Inactive color | `--n-sand-800` (#7A6E62 warm) | `--color-neutral-600` (cool gray)    | **[D]** |
| `count` badge  | absent                        | `TabItem.count` → `(3)`              | **[+]** |
| Scroll         | none                          | `overflow-x:auto`, scrollbars hidden | **[+]** |

_(The prose claims active goes SemiBold. The live DS does not change weight — `.n-tab.active` sets only `color`
and `border-bottom-color`. We followed the prose.)_

Ours has `role="tablist"`/`role="tab"` but **no `aria-controls` and no `role="tabpanel"`** — panels are the
caller's problem. Worth fixing in Phase 0.

**Accordion is genuinely missing as a shared primitive**, but the pattern is implemented **twice**, and the two
disagree with each other:

- `src/features/listings/components/expandable-section/` — borderless; `.accordionToggle` uses **`border-top`**;
  title 15px/600 `--color-neutral-900`; chevron `--color-neutral-500`. Dual-mode: passing `maxCollapsedLines`
  silently switches it to text-truncation and **discards `title`**.
- `src/components/layout/collapsible-card/` — card chrome (`background: var(--color-white)`, 1px border, 8px
  radius, hard-coded `box-shadow: 0 1px 3px rgb(0 0 0 / 4%)`); title **17px** `--color-primary-500`; chevron
  `--color-accent-500`.

The DS has **one** treatment: borderless, `border-bottom` per item, 15px/500 near-black title, muted sand
chevron, no card. `ExpandableSection` is the closer of the two (**[D]** on title weight 600 vs 500, and
`border-top` vs `border-bottom` — which changes which edge the rule sits on and therefore how a stack of items
reads at its top and bottom). `CollapsibleCard` is a **different component** by DS standards. **[S]** —
consolidating them is a Phase 0 decision, not a restyle.

**Behavioral rule the prose got right and Phase 0 must keep:** the DS states _"Collapsing specs by default is a
conversion killer … Accordion exists to tidy the page after first read."_ Specs must default to **expanded**.

Both of ours use the `grid-template-rows: 0fr → 1fr` animation, which the DS does not specify. **[+]**

### 2.6 Product card details, grid, and Seller Card

**`n-pgrid`** is one line — `display:grid; grid-template-columns:repeat(3,1fr); gap:8px;` — a 3-up grid at the
demo's ~300px mock width, i.e. **3 columns on mobile**.

We have **two competing grids**, and they disagree:

- `src/features/listings/components/listing-grid/` — `repeat(2, minmax(0,300px))` → 3 at md → 4 at lg, with
  `gap: var(--space-sm)`. **`--space-sm` and `--space-md` are undefined** (the real scale is `--spacing-*`), so
  `gap` falls back to `normal` (0). Used by browse, search, watchlist, infinite-scroll.
- `src/components/layout/grid/` — fluid `repeat(N, minmax(0,1fr))`, `gap: var(--spacing-200)` (8px, matching the
  DS). Used by home.

So **home and browse render the same card in two different grids, one of them with collapsed gutters.** The
undefined-token bug also affects `empty-state.module.scss`, `category-browse.module.scss` and
`category/[slug]/not-found.module.scss` (which additionally reference `--space-3xl`, `--space-4xl`). **[S]** for
the two-grid split; the undefined tokens are a plain bug to fix in Phase 0.

**Card internals:**

```css
.n-cp-cond {
  position: absolute;
  bottom: 8px;
  left: 8px;
}
.n-cp-watch {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.875rem;
  color: #fff;
  cursor: pointer;
}
.n-cb-price {
  font-size: 1rem;
  font-weight: 700;
  color: var(--n-orange-500);
  margin-bottom: 0.25rem;
}
.n-cb-title {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--n-neutral-900);
  line-height: 1.35;
}
.n-cb-seller {
  font-size: 0.75rem;
  color: var(--n-sand-800);
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
```

|                 | DS                                            | Ours                                                 | Bucket     |
| --------------- | --------------------------------------------- | ---------------------------------------------------- | ---------- |
| Condition badge | `bottom:8px; left:8px` — **bottom**-left      | `top` / `left` `8px` — **top**-left                  | **[S]**    |
| Watch button    | `top:8px; right:8px`, 28px, `rgba(0,0,0,0.3)` | `top`/`right` 8px                                    | ✓ position |
| Content order   | **price → title → seller**                    | **title → price → location**                         | **[S]**    |
| Price           | 16px / 700 / orange                           | 17px / 700 / (color not set here)                    | **[D]**    |
| Title           | 14px / 500, `line-height:1.35`                | **no `font-size`** (inherits), weight 700            | **[D]**    |
| Seller line     | present, 12px, w/ inline SHOP pill            | **absent** — replaced by `location` 10px             | **[S]**    |
| Reviews         | absent from DS                                | `<Reviews count={0} average={0} />` hard-coded zeros | **[S]**    |

Moving the condition badge from bottom-left to top-left puts it in the same corner region as nothing, but it
changes the card's read: the DS pins condition to the photo's _base_ (where it reads as a caption on the image)
and reserves the _top_ corners for the watch affordance alone.

The missing seller line is the bigger gap — the DS card carries seller attribution with an inline SHOP pill on
every card; ours carries city/state instead. That is a marketplace-trust decision, not a styling one, and worth
raising with the owner rather than silently "fixing".

_(Prose contradictions here: it calls the photo ground a **"dark letterbox bg"** — live is `--n-sand-400`
#E3D1B4, a light parchment; and the watch circle **"frosted glass … 30px"** — live is a plain 28px
`rgba(0,0,0,0.3)` scrim with **no `backdrop-filter`**.)_

**Seller Card — greenfield, confirmed.** No `seller-card` / `shop-card` exists.

```html
<div class="n-sc">
  <div class="n-sc-row">
    <div style="display:flex; align-items:center; gap:0.75rem">
      <div class="n-av">KH</div>
      <div>
        <div class="n-av-name">Kyle Holloway</div>
        <div class="n-av-sub">Shop · 4.9★ · Ships in 24h</div>
      </div>
    </div>
    <button class="n-btn n-btn-ghost n-btn-sm">Message</button>
  </div>
  <div class="n-trust-row">
    <div class="n-tc"><span class="n-ct-dot"></span> Verified</div>
    <div class="n-tc"><span class="n-ct-dot"></span> 327 sales</div>
    <div class="n-tc"><span class="n-ct-dot"></span> 2 returns</div>
  </div>
</div>
```

```css
.n-sc { background:var(--n-surface-raised); border:1px solid var(--n-sand-500);
        border-radius:var(--n-radius-500); padding:1.25rem; max-width:420px; box-shadow:var(--n-shadow-200); }
.n-sc-row    { display:flex; justify-content:space-between; align-items:center; gap:0.75rem; margin-bottom:0.875rem; }
.n-av        { width:40px; height:40px; border-radius:50%; …; background:var(--n-green-500); color:#fff;
               font-size:0.875rem; font-weight:700; }
.n-av-name   { font-weight:600; font-size:0.9375rem; color:var(--n-neutral-900); }
.n-av-sub    { font-size:0.75rem; color:var(--n-sand-800); margin-top:0.15rem; }
.n-trust-row { display:flex; gap:1rem; flex-wrap:wrap; }
.n-tc        { font-size:0.6875rem; color:var(--n-sand-800); display:flex; align-items:center; gap:0.35rem; }
.n-ct-dot    { width:6px; height:6px; border-radius:50%; background:var(--n-green-300); flex-shrink:0; }
```

**Exactly two rows: identity+action, then trust.** The prose invents a third — _"Stats row: `--c-fill` bg,
2-column grid (Response time, Joined/Ships In)"_ — that **does not exist in the live DS**. It also says the trust
row is _"green checkmark badges"_; the live DS uses **6px green dots** (`.n-ct-dot`). Anyone building from the
prose ships a three-row card with checkmarks. **[S]**

The nearest thing we ship, `src/features/members/components/trust-stat-row/`, is a reasonable seed but drifts on
every surface value: `background: var(--color-white)` (DS: `--n-surface-raised` parchment — see §1.1),
`--radius-300` 8px (DS: 12px), `--spacing-400` 16px padding (DS: 20px), `--shadow-100` (DS: `--shadow-200`),
`--color-neutral-200` border (DS: `--n-sand-500`). **[D]** throughout, **[S]** on the white ground.

**Naming trap for implementers:** `.n-ct-dot` is a **seller-trust dot**, defined in the Seller Card block. The
condition track's dots are `.n-ct-t`. Both start `n-ct-`. Do not merge them.

### 2.7 Spec Table, Offer, Fees

```css
.n-spec-table {
  border-top: 1px solid var(--n-sand-500);
}
.n-spec-row {
  display: flex;
  justify-content: space-between;
  padding: 0.6rem 0;
  border-bottom: 1px solid var(--n-sand-500);
}
.n-spec-key {
  font-size: 0.8125rem;
  color: var(--n-sand-800);
  font-weight: 400;
}
.n-spec-val {
  font-size: 0.8125rem;
  color: var(--n-neutral-900);
  font-weight: 500;
}
```

`src/features/listings/components/spec-table/` exists and is structurally sound (`dl > div.row > dt + dd`), but
its key styling comes **straight from the prose and contradicts the live DS**:

|              | Live DS                                             | Ours                              | Prose said         | Bucket  |
| ------------ | --------------------------------------------------- | --------------------------------- | ------------------ | ------- |
| Key size     | **13px**                                            | 10px                              | "10px"             | **[D]** |
| Key weight   | **400**                                             | 600                               | "SemiBold"         | **[D]** |
| Key case     | **sentence case** ("Gear ratio")                    | `text-transform: uppercase`       | "uppercase"        | **[S]** |
| Key tracking | none                                                | `0.06em`                          | —                  | **[D]** |
| Value size   | 13px                                                | 14px                              | "14px"             | **[D]** |
| Rules        | `border-top` on table **+** `border-bottom` per row | `border-top` per row except first | "1px fill divider" | **[D]** |

Our spec table is the **only** component in the inventory using `text-transform` and `letter-spacing` — and it
got both from a prose sentence the live DS contradicts. The DS renders keys as quiet sentence-case body text at
the same size as the value; we render them as loud uppercase micro-labels. Visually these are different
components.

**Offer bubble** — `src/features/messaging/components/offer-bubble/` exists:

```css
.n-offer-b {
  background: var(--n-sand-200);
  border: 1.5px solid var(--n-sand-500);
  border-radius: var(--n-radius-500);
  padding: 1rem;
  margin: 0.5rem 0;
}
.n-offer-lbl {
  font-size: 0.625rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--n-sand-800);
  margin-bottom: 0.25rem;
}
.n-offer-amt {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--n-neutral-900);
}
.n-offer-note {
  font-size: 0.75rem;
  color: var(--n-sand-800);
  margin-top: 0.2rem;
  margin-bottom: 0.875rem;
}
.n-offer-acts {
  display: flex;
  gap: 0.5rem;
}
```

|              | Live DS                          | Ours                                | Prose said                   | Bucket         |
| ------------ | -------------------------------- | ----------------------------------- | ---------------------------- | -------------- |
| Background   | `--n-sand-200` parchment         | `--color-white`                     | "White bg"                   | **[S]** (§1.1) |
| Border       | **1.5px `--n-sand-500`** (sand)  | 1.5px `--color-accent-500` (orange) | "1.5px orange border"        | **[D]**        |
| Label color  | **`--n-sand-800`** (muted brown) | `--color-accent-500` (orange)       | "10px bold uppercase orange" | **[D]**        |
| Label weight | 600                              | 700                                 | "bold"                       | **[D]**        |
| Radius       | `--n-radius-500` (12px)          | `--radius-500` (12px)               | —                            | ✓              |
| Amount       | 24px / 700 / neutral-900         | 24px / 700 / neutral-900            | "24px bold"                  | ✓              |

Ours is a **white card with an orange border and an orange label**; the DS's is a **parchment card with a sand
border and a muted label**. Every difference traces to the same prose sentence. The DS deliberately keeps the
offer bubble quiet and lets the amount carry the emphasis.

The DS demo shows **two** actions (Accept primary-sm, Decline **ghost**-sm); the prose specifies three including
a `ghost-danger`. The DS defines **no danger button at all** — another case where the prose asks for a variant
its own DS omits. Ours wins per the owner ruling.

**Fee rows** — `src/features/listings/components/fee-calculator/`:

```css
.n-fee-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.6rem 0;
  border-bottom: 1px solid var(--n-sand-500);
  font-size: 0.875rem;
}
.n-fee-lbl {
  color: var(--n-sand-800);
}
.n-fee-net {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.875rem 0;
  font-size: 1rem;
  font-weight: 700;
  color: var(--n-neutral-900);
  border-top: 2px solid var(--n-neutral-900);
  margin-top: 0.25rem;
}
```

|               | Live DS                                    | Ours                                                 | Prose said                            | Bucket  |
| ------------- | ------------------------------------------ | ---------------------------------------------------- | ------------------------------------- | ------- |
| Container     | **none** — bare rows on the parent surface | `.card` white, 1px border, 8px radius, 20px pad      | "White surface, border, 20px padding" | **[S]** |
| Row separator | `border-bottom` per row                    | none on `.row`                                       | —                                     | **[D]** |
| Net rule      | **`border-top: 2px solid` near-black**     | `.divider` — a **1px `--color-neutral-300` `<div>`** | "divider"                             | **[S]** |
| Net color     | **`--n-neutral-900`** (near-black)         | `--color-success-500` (green)                        | "success green"                       | **[D]** |
| Net size      | **16px**                                   | 13px                                                 | "20px bold"                           | **[D]** |

Three different numbers for the net row across three sources — DS 16px near-black, prose 20px green, ours 13px
green. The DS's heavy 2px black rule above the total is a distinctive detail the prose flattens to "divider" and
we implement as a hairline gray div.

---

## 3. Where the live DS contradicts `docs/design/v1/components/extraction.md`

Each row is a trap Phase 0 walks into if it builds from the prose. **17 direct contradictions.**

| #   | Component       | Prose claims                                            | Live DS actually                                    | Impact                |
| --- | --------------- | ------------------------------------------------------- | --------------------------------------------------- | --------------------- |
| 1   | Button          | radius `--radius-400` (10px)                            | `--n-radius-800` — **999px pill**                   | shape of every button |
| 2   | Button          | sizes 52 / 44 / 36 / 28px                               | 48 / 40 / 32px                                      | all height tokens     |
| 3   | Input           | 48px height                                             | **40px**                                            | `--height-input`      |
| 4   | Input           | `--radius-400` (10px)                                   | `--n-radius-300` (8px)                              | field shape           |
| 5   | Input           | 1px border                                              | **1.5px**                                           | field weight          |
| 6   | SHOP pill       | **orange** fill                                         | `--n-green-500` — **green**                         | brand signal          |
| 7   | Condition "New" | `green-500`                                             | `#F5EDDF` parchment + sand border, dark text        | badge treatment       |
| 8   | Condition track | 2px line, **orange** fill                               | **4px** line, **green** fill                        | the whole component   |
| 9   | Condition track | dots on the track, 3 states, 18px current + checkmark   | 10px uniform dots in a **row below**, binary on/off | composition           |
| 10  | Seller card     | has a **stats row** (2-col grid)                        | **no stats row** — 2 rows only                      | invents a row         |
| 11  | Seller card     | trust = "green checkmark badges"                        | 6px green **dots**                                  | trust treatment       |
| 12  | Seller card     | avatar **lg (48px)**, message btn 28px **filled green** | avatar **40px**, btn `ghost` `sm` (32px)            | header composition    |
| 13  | Spec table      | key 10px SemiBold **uppercase**                         | key **13px weight 400 sentence case**               | table voice           |
| 14  | Offer bubble    | white bg, **orange** border, orange label               | sand-200 bg, **sand** border, sand-800 label        | emphasis model        |
| 15  | Fee net         | **success green, 20px**                                 | **neutral-900, 16px**, over a 2px black rule        | total treatment       |
| 16  | Product photo   | "dark letterbox bg"                                     | `--n-sand-400` (#E3D1B4) — **light parchment**      | placeholder           |
| 17  | Watch button    | "frosted glass, 30px"                                   | 28px `rgba(0,0,0,0.3)`, **no `backdrop-filter`**    | overlay               |

Plus two contradictions **inside the DS itself**, flagged in §1.5 (bottom nav pill-vs-bar; FAB 48px-vs-52px) and
one **between the two extraction docs** (`--height-nav-bottom` 60px vs 64px).

**Pattern:** the prose is systematically _louder_ than the DS — it uppercases what the DS leaves sentence-case,
turns sand into orange, turns dots into checkmarks, and adds rows that do not exist. Where the prose and the live
DS disagree about emphasis, **the live DS is always the quieter of the two.**

---

## 4. Bucket counts

| Bucket           | Count  | Meaning                                                             |
| ---------------- | ------ | ------------------------------------------------------------------- |
| **STRUCTURAL**   | **21** | different composition/nesting/shape — a token pass cannot fix these |
| **VARIANT GAP**  | **6**  | DS defines a variant we do not have                                 |
| **VALUE DRIFT**  | **58** | same structure, different number                                    |
| **WE HAVE MORE** | **14** | we ship something the DS omits — **keep** per the owner ruling      |

**STRUCTURAL (21):** never-white violation (78 files) · top nav single row · condition track vs radio list ·
product card box + padding + shadow · card content order · card badge corner · missing seller line · hard-coded
`Reviews` zeros · Sell FAB not raised · button shape (rect vs pill) · button height model · ghost as modifier not
variant · pill shape · pill as `div>p` block · pill white-text-always inversion · condition badge data-driven
colors · toast styled as banner · input `.container` extra nesting · toggle gradient · two competing grids ·
`CollapsibleCard` vs `ExpandableSection` split · spec key uppercase · fee-calculator card chrome · fee net rule.
_(Counted as 21 after merging the card and pill sub-items.)_

**VARIANT GAP (6):** Button `size` prop absent · Button `-ghost` as a real variant · Toast `-info` · DS pill
variants `-tag`/`-active`/`-new` etc. have no counterpart · Accordion has no shared primitive · Seller Card has
no implementation.

**WE HAVE MORE (14) — keep all:** Button `danger`/`dark`/`light`/loading/icon slots/`fullWidth` · Banner `.info`
· Banner title/description/action structure + `aria-live` · Toast dismiss + auto-timeout · ConditionBadge tooltip

- 44px touch target · Tabs `count` + horizontal scroll · Accordion `0fr→1fr` animation · `saturate(1.4)` on the
  nav glass · our `--color-*-100/200` tokens where the DS uses six raw hexes · cart icon (previously settled) ·
  `:focus-visible` rings throughout — **the live DS has exactly one focus rule in 78 classes** (`.n-input:focus`)
  · responsive behavior — **the live DS has zero media queries touching any `n-*` class** · reduced-motion
  handling · `prefers-color-scheme` handling (DS has none).

> Those last five matter: the DS component layer is **single-breakpoint, single-theme, and almost entirely
> focus-blind**. Every accessibility and responsive affordance we ship is an omission-win. Phase 0 must not
> "align to the DS" by removing them.

---

## 5. Recommendations for Phase 0

**Do first — they change what gets built:**

1. **Settle the white-surface question with the owner** (§1.1). It affects 78 stylesheets and every component
   below. Until it is settled, Phase 0 rebuilds will bake `#fff` deeper.
2. **Add the parchment search row to `TopBar`** (§1.2). The `search-pill` component already exists; the row does
   not. This closes the original navigation error.
3. **Do not adopt `heights.scss` as DS truth** (§0). Six of seven values are contradicted or unsupported. Button
   and Input currently ignore them — keep it that way, or re-derive from the live DS (40 / 32 / 48px buttons,
   40px input).
4. **Rebuild Button as a pill** (§2.1) and **Toast as a solid pill** (§2.3). These two shape changes deliver more
   visible DS alignment than any other single edit.

**Repairs that must land before or with the redesign:**

5. `text-area`, `select`, `radio-button` do not import their stylesheets — currently browser-default (§2.4).
6. `--space-sm` / `--space-md` / `--space-3xl` / `--space-4xl` are undefined; browse-grid gutters silently
   collapse to 0 (§2.6).
7. Consolidate `ListingGrid` and `Grid`; home and browse currently disagree (§2.6).
8. Consolidate `ExpandableSection` and `CollapsibleCard` against the DS's single accordion treatment (§2.5).

**Greenfield, build from the CSS in this report, not the prose:**

9. **Seller Card** — two rows, not three; dots, not checkmarks; parchment, not white (§2.6).
10. **Condition Track** — 4px line, green fill, dots in a row _below_ the bar (§1.3).

**Raise with the owner rather than deciding silently:**

11. The product card's **seller line** (DS) vs **location line** (ours) — a trust/marketplace decision (§2.6).
12. The `<Reviews count={0} average={0} />` hard-coded zeros on every card (§2.6).

---

## Appendix — full `n-*` class inventory (78)

`n-acc-body` `n-acc-chev` `n-acc-header` `n-acc-item` `n-acc-title` `n-av` `n-av-name` `n-av-sub` `n-banner`
`n-banner-error` `n-banner-success` `n-banner-warning` `n-bnav` `n-btab` `n-btn` `n-btn-disabled` `n-btn-ghost`
`n-btn-lg` `n-btn-orange` `n-btn-primary` `n-btn-sm` `n-cb` `n-cb-price` `n-cb-seller` `n-cb-title` `n-cp`
`n-cp-cond` `n-cp-watch` `n-ct-dot` `n-ct-fill` `n-ct-lbl` `n-ct-line` `n-ct-t` `n-ct-tier` `n-ct-wrap`
`n-fee-lbl` `n-fee-net` `n-fee-row` `n-fg` `n-input` `n-lbl` `n-nav-icon` `n-nav-icons` `n-offer-acts`
`n-offer-amt` `n-offer-b` `n-offer-lbl` `n-offer-note` `n-pc` `n-pgrid` `n-phone-chrome` `n-phone-content`
`n-pill` `n-pill-active` `n-pill-fair` `n-pill-good` `n-pill-new` `n-pill-shop` `n-pill-tag` `n-pill-verygood`
`n-sc` `n-sc-row` `n-sell-fab` `n-spec-key` `n-spec-row` `n-spec-table` `n-spec-val` `n-tab` `n-tabs` `n-tc`
`n-toast` `n-toast-error` `n-toast-info` `n-toast-success` `n-toggle` `n-topnav` `n-trust-row` `n-wordmark`

Used in markup but **undefined in CSS**: `n-btab-badge` (inline-styled only).
Defined but **unused**: `n-phone-content`.

**Full `--n-*` token set (25):**
`error-500:#B91C1C` · `green-100:#D6E9E4` · `green-300:#6BAD99` · `green-400:#3D8C75` · `green-500:#1E4A40` ·
`neutral-900:#1C1C1C` · `orange-100:#FBE9D9` · `orange-500:#E27739` · `radius-300:8px` · `radius-400:10px` ·
`radius-500:12px` · `radius-800:999px` · `sand-100:#FAF7F2` · `sand-200:#F5EDDF` · `sand-300:#EDE0CB` ·
`sand-400:#E3D1B4` · `sand-500:#D9CCBA` · `sand-800:#7A6E62` · `sand-900:#4A3F35` ·
`shadow-200` · `shadow-300` · `shadow-sell` · `success-500:#1A6B43` · `surface-overlay:#FAF7F2` ·
`surface-page:#EDE0CB` · `surface-raised:#F5EDDF` · `warning-500:#B86E0A`

No height, spacing, or typography tokens exist in the live DS.
