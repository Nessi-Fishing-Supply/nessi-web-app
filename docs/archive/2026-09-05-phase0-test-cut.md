# Phase 0 — the 324-test cut

> **Status: shipped 2026-09-05 — historical record.** The item-by-item cut list is gone; the repo's
> test suite is the source of truth for what exists now. Rescued on 2026-09-05 from
> `.superpowers/sdd/2026-09-04-redesign-phase0-component-layer/test-cut-plan.json`, gitignored at
> `.gitignore:36` and otherwise lost. What is kept here is the **diagnosis** — why 324 tests were
> worth deleting — and the policy that came out of it.

## The numbers

| Moment                                | Files | Tests | Verified                           |
| ------------------------------------- | ----- | ----- | ---------------------------------- |
| Before Phase 0 (`aebeb991`)           | 149   | 1,370 | yes — worktree run at that commit  |
| Peak, after authoring, before the cut | 172   | 1,859 | **no** — see below                 |
| After the cut                         | 170   | 1,535 | yes — `pnpm test:run`, all passing |

The peak row is the one number nobody can re-derive — that state was never committed. The plan's own
snapshot, hours earlier, counted 173 files / 1,846 tests. Treat 1,859 as reported, not measured.

## Why 324 tests were removable

Both root causes are the same thing twice: **the fleet was testing components whose contract is
visual, in a runtime that paints nothing.** Neither substitute it reached for is observable.

**1. A CSS-module import in a test is a proxy, not a stylesheet.** `vitest.config.mts` sets no `css`
option, so Vitest's default applies and `.module.scss` imports never touch compiled CSS. Probed
2026-09-05: `Object.keys(styles)` is `[]`, and `styles.zzzNotAClassAnywhere` — a class in no
stylesheet in the repo — returns `"_zzzNotAClassAnywhere_3374b8"`.

One correction to how this was written up at the time: the proxy does **not** return the bare key.
`styles.pill === "pill"` is false; it is `"_pill_3374b8"`, key plus a per-file hash. The consequence
is unchanged, and is the part that matters: both sides of `expect(el).toHaveClass(styles.x)`
evaluate the same proxy expression, so it passes whether or not `.x` exists in the SCSS, and
whether or not `.x` does anything. It proves a key was passed through. Nothing else.

**2. happy-dom has no layout engine.** `environment: 'happy-dom'` means no paint, no cascade, no
`var()` resolution. A test that wanted to check appearance therefore read the stylesheet off disk
with `readFileSync` and picked it apart with a regex — asserting on source text, in a file the
component never loads at runtime. **12 test files still do this.**

## Validated by mutation, not by staying green

A green suite after deleting tests proves nothing — that is the result whether the cut was safe or
catastrophic. So six deliberate bugs were introduced and the slimmed suite was asked to catch them:
an inverted `inert` on BottomSheet, the offer floor moved 70% → 30%, the fee 6% → 9%, stripped
`aria-label`s, a weakened open-redirect guard, and a loosened permission ladder. It caught all six.

Three were re-run on 2026-09-05 against the shipped suite and still fail it — 18 tests across 7
files: `src/features/messaging/utils/offer-validation.ts:1`,
`src/features/shared/utils/format.ts:65`, `src/components/layout/bottom-sheet/index.tsx:67`.

## Standing policy

**A test that reads a stylesheet with `readFileSync`, or asserts on a CSS-module class name, is not
a behavior test.** Do not write one, and do not count one as coverage.

## Still owed

Roughly 18 grep-based tests survived the cut, for one reason: CI has no browser, so they are the
only gate on what they check. `.github/workflows/ci.yml` runs lint, lint:styles, typecheck,
format:check, test:run and build — nothing that renders a page.

`scripts/contrast-audit.mjs` measures real painted pixels in Chromium and exits non-zero on a
failing route. It is wired to `pnpm audit:contrast` (`package.json:16`) and **not** wired into CI.
Doing that — extended to focus indicators and tap targets — is what turns those greps from
load-bearing into deletable. Delete them first and you ship a WCAG regression under a green suite.

Smaller and still open: four control tests assert on a CSS-module class name and are tautologies by
the argument above — input, radio-button, text-area and select under `src/components/controls/`.
