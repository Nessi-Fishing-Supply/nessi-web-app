# Screenshots

Eighteen captures of two different pages, all taken 2026-03-23 and committed in `05373ac4`.

This file used to say screenshots "could not be captured in this session because Playwright browser
tools were not available", then listed 52 filenames for someone to produce by hand —
`01-navigation.png` through `52-voice-tone.png`. That was true the day `/ds-sync-components` wrote it
(`afe662ec`) and stopped being true a few commits later. Not one of the 52 was ever created, the
numbered series is not planned, and `ls | grep -cE '^[0-9]{2}-'` still returns 0. Two sets exist
instead.

## `ref-*` — the design system itself

Captured from https://folio.obvious.ai/obvious/nessi-design-system, the live DS (`AGENTS.md:12`).
Its hero and footer label it **v2.1 · March 2026**, and `05373ac4` names folio as the reference
`/dev/components` was rebuilt against.

These are the visual authority behind the prose in `docs/design/v1/components/extraction.md`. Open
them whenever that paraphrase reads ambiguously — paraphrasing instead of looking is what got the
navigation built inverted (`docs/design/v1/components/live-ds-structural-diff-2026-09-04.md:10`).

`ref-colors.png` · `ref-commerce.png` · `ref-components.png` · `ref-editorial.png` ·
`ref-footer-cta.png` · `ref-hero.png` · `ref-navigation.png` · `ref-principles.png` ·
`ref-spacing.png` · `ref-typography.png` · `reference-full-page.png` (the whole page, 1178 × 12788)

## `showcase-*` — our own `/dev/components` page

The same sections as rendered by `src/app/(frontend)/dev/components/page.tsx`, for side-by-side
comparison against the `ref-*` shots above.

`showcase-commerce.png` · `showcase-components.png` · `showcase-footer.png` · `showcase-hero.png` ·
`showcase-hero-v2.png` · `showcase-nav-v2.png` · `showcase-v1.png`

Two of them are not what their names suggest, so don't reach for one as a clean "after":

- `showcase-hero.png` is the hero with its background photograph still missing;
  `showcase-hero-v2.png` is the same hero once the image was wired up. `-v2` means second pass, not
  DS v2.
- `showcase-v1.png` caught the page inside its error boundary — _"Invalid src prop
  (https://api.dicebear.com/7.x/initials/svg?seed=other) on `next/image`, hostname
  "api.dicebear.com" is not configured"_. The same commit added `api.dicebear.com` to
  `remotePatterns` (`next.config.mjs:29`). Only the top nav and category bar are real in that shot.

## Do not delete these to reclaim disk

A docs audit proposed deleting eight `showcase-*` files as build detritus. A challenge review blocked
seven of the eight; only `showcase-v1-full.png` went, as a redundant duplicate of `showcase-v1.png`.
The two sets survived for different reasons, and both still hold:

- **`showcase-*` cannot be re-taken at all.** The Phase 0 rebuild has since replaced the components
  these render, so loading `/dev/components` today gives you the new design. They are the only record
  of the March state — the "before" half of every before/after the redesign program claims.
- **`ref-*` can be re-taken today, but is not a cache.** folio answered HTTP 200 on 2026-09-05. It is
  also a third-party page that has already changed underneath this repo once: the v2.0 host every
  written doc in `docs/design/v1/` was extracted from,
  `https://0m34aamgen-7200.hosted.obvious.ai/design-system.html`, now returns HTTP 503
  (`docs/design/v1/components/metadata.json:4`). Treat `ref-*` as a dated snapshot of v2.1.

## `docs/design/v1/screenshots/` is a different set, not a duplicate

One level up sit seven files from the earlier `/ds-sync` token run, and they are of **v2.0** — the
sandbox-hosted page that is now dead, not the v2.1 page the `ref-*` shots above show:

| File                                                         | What it is                                                        |
| ------------------------------------------------------------ | ----------------------------------------------------------------- |
| `colors.png`, `typography.png`, `spacing.png`, `buttons.png` | v2.0 foundation sections — sidebar layout, "Created with Obvious" |
| `full-page.png`                                              | the v2.0 page end to end, 1440 × 55362                            |
| `showcase-before.png`, `showcase-after.png`                  | our `/dev/components` page either side of the token migration     |

Those v2.0 captures, plus `docs/design/component-showcase-reference.html` and
`docs/design/design-system-full.png`, are the only surviving picture of the version this repo's
written specs actually describe. That source really is gone.
