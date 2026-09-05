# Rendered contrast audit — method and known limits

**Tool:** `scripts/contrast-audit.mjs` · **Run:** `pnpm audit:contrast` · **Status:** live, and
deliberately **not** a CI gate

Written 2026-09-05, when the script was rescued out of the gitignored `.superpowers/` tree and wired
into `package.json:16`. The script points back here for its method (`scripts/contrast-audit.mjs:5`),
and `exceptions.md` § 6 cites "the browser audit" as evidence. Both now resolve to this file.

## What it measures, and why it has to be a browser

WCAG 2.1 AA: **4.5:1** for normal text, **3:1** for large text — `>= 24px`, or `>= 18.66px` **and**
bold. The script applies exactly that split (`scripts/contrast-audit.mjs:101-102`). SC 1.4.11 asks
3:1 of non-text UI — borders, icons, state marks — but **the script does not check 1.4.11.** It only
visits elements that own a direct text node (`:84-89`). Non-text contrast is still hand-measured and
recorded in `exceptions.md`.

Contrast is a property of the **composite** of a text color and whatever is actually painted behind
it, and that composite only exists after the cascade resolves, after `var()` resolves, and after
layout puts the element on top of a particular ancestor. jsdom has no layout engine and does not
resolve custom properties, so no Vitest test in this repo can see it. Stylelint cannot either: a
color pair is only wrong in combination, and the two halves usually live in different files.

Nessi makes this sharper than most apps. It is image-heavy, and the recurring failure is text over
**seller-supplied photography**, where the ground is not ours at all — see `exceptions.md` § 6, which
scores every such overlay against a pure white photograph.

## How to run it

Two terminals:

```
pnpm dev             # terminal 1
pnpm audit:contrast  # terminal 2
```

A base URL can be passed positionally to probe a deploy instead: `node scripts/contrast-audit.mjs
https://…` (`:32`). It probes six routes (`:35`) — `/`, `/search`, `/sell`, `/cart`,
`/dev/components`, `/this-route-does-not-exist` — at 390px and 1440px (`:37-40`), and exits 1 on any
confident failure (`:169`).

Those six are the routes that render without a session or seeded data. **Everything behind auth is
unmeasured**: dashboard, listing detail, checkout, inbox, orders — most of the marketplace.

## Read its output skeptically. This is the section that matters.

The background model is one function: `backgroundOf` (`:70-79`) walks ancestors for the first
`background-color` with alpha above 0.5. That is all it does, so it is blind to **gradients** (a
gradient is `background-image`), **photographs**, **positioned scrim siblings painted underneath**,
and `:disabled` — which WCAG 1.4.3 exempts and the script has never heard of.

A solid color spelled as `linear-gradient(x, x)` therefore reads as no background at all. That is not
hypothetical. `Tabs` painted its 2px rail exactly that way, because `background-color` cannot be
size-limited to a 2px band; `src/components/controls/tabs/tabs.module.scss:20-25` records the whole
trap. The resting label was `--color-surface-800`, which is **3.14:1** against the rail sand it
actually sat on and **4.27:1** against `--surface-raised`, the ground a walking tool lands on instead
(`tabs.module.scss:74`). The tool would have reported 4.27 — wrong ground, wrong number, and a
failure only by accident.

The error runs in both directions:

- **False failures, verified.** The 2026-09-05 run prints `featured-listing-card`'s title at
  **1.3:1** and `Avatar`'s initials at **1.16:1**, both flagged `confident`. Both are fine. The title
  sits on `.bottomOverlay`'s flat `rgb(0 0 0 / 65%)` film
  (`featured-listing-card.module.scss:188-193`), computed in `exceptions.md` § 6 at 6.98:1 against a
  pure white photo; the initials sit on a per-name gradient set inline (`avatar/index.tsx:108`) whose
  stops were chosen dark enough to carry white text (`avatar/index.tsx:34`).
- **False passes, structural and invisible.** A finding is only recorded if it fails — the loop
  `continue`s at `:105` the moment the measured ratio clears the bar, before anything notes that the
  ground was a guess. There is no "passed, but the ground was unknown" line. The `(+N skipped)` note
  (`:148-150`) catches only the items that failed _and_ found no painted ancestor.

So: **a number from this tool is a claim, not a measurement.** `confident: true` means "an ancestor
painted something", not "that is what is behind this text". Anything over imagery, a gradient or a
scrim must be re-checked by screenshotting the exact rect and reading the painted pixel. A green run
is not evidence of anything.

## The showcase dominates the numbers

`/dev/components` is one of six routes and, in the run of 2026-09-05, **43 of 43** findings: every
other route passes at both widths, and the showcase reports 22 at 390px and 21 at 1440px. On
2026-09-04 the same route reported **143** (`.superpowers/…/decisions.md`, untracked), before item I2
rebuilt it. Re-derive the number before quoting either one.

It is a dev surface and nothing ships from it — but it is also the only place many components render
at all without a session, so a defect found there can be a real defect. Triage every finding
individually. All 43 in the current run trace to a gradient the tool cannot see (`avatar`,
`category-tile`, `shop-highlight`, `featured-listing-card`, `shop-upgrade-prompt`) or to a
`:disabled` control WCAG exempts (`quantity-stepper`, `text-area`, `radio-button`, `checkbox`).
Checked one by one, not inferred from the totals.

## It is not in CI, and that is an open decision

`.github/workflows/ci.yml` runs lint, lint:styles, typecheck, format:check, test:run and build. There
is no contrast step, and that is the only workflow in the repo. The script exits non-zero, so it
could gate.

What adding it would cost: a Playwright browser download in Actions, a **running** app for it to
probe — the CI job builds but never starts a server — and those minutes on every PR. The flake risk
is real too: it navigates on `networkidle` with a `domcontentloaded` fallback (`:138-141`), and a
gate whose failures are mostly artifacts of the ancestor walk teaches people to skip it.

It becomes a reasonable gate once it is narrowed: real routes only, showcase excluded, and some way
to mark a computed scrim as measured elsewhere. Until then it stays a tool you run on purpose.
