# docs/archive

Documents that are no longer true. They are kept for provenance — so you can see what was planned,
what was decided, and what changed — never as instructions.

**Nothing in this folder describes the current system.** Do not build from a file in here, do not
cite one as evidence of how Nessi behaves today, and do not "update" one to match the code. If a
fact in an archived doc is wrong, that is the point: the doc records what was believed on the date
in its name. Correct a misleading _framing_ with a banner; leave the body as written.

For what is actually true today, read the root `CLAUDE.md` and the per-feature `CLAUDE.md` files.
For what is still outstanding before launch, read `docs/launch-checklist.md`.

## Naming

`YYYY-MM-DD-slug.md`, where the date is the day the document was **written**, not the day it was
archived. Move files in with `git mv` — keeping the file's history matters more than a tidy diff.

## Every file carries a banner

Directly under the `#` title, before anything else, a blockquote in one of two shapes:

- **Shipped work** — `> **Status: shipped YYYY-MM-DD — historical record.**` plus a line saying the
  repo is the source of truth now and the unticked `- [ ]` boxes are not outstanding work.
- **Superseded work** — `> ## ⚠️ Archived YYYY-MM-DD — superseded, do not build from this`, plus
  the specific deltas between the doc and the repo.

Either shape must name **what superseded it and when**, with a path a reader can open —
`docs/superpowers/plans/2026-03-23-otp-auth-refactor.md`, not "a later refactor". A banner that only
says "outdated" sends the reader nowhere, and is worse than no banner because it looks handled.
