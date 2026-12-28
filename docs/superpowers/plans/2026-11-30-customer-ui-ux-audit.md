# Customer-Facing UI/UX Audit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce a ranked, screenshot-backed audit of every surface a Nessi shopper can reach, measured against Reverb, with a design direction section drawn from five outdoor brands.

**Architecture:** A Playwright script captures each surface at fixed widths into a git-ignored folder and writes a manifest of console errors and failed requests. It runs twice: once on today's sparse local database, once after a hand-applied seed file adds about 60 listings. Interactive flows and the comp sites are driven by hand, and everything is written up as a private report page plus a markdown copy.

**Tech Stack:** Playwright (already in `node_modules`), local Supabase (Postgres in Docker), Next.js dev server on port 3001, Artifact for the report page.

**Spec:** `docs/superpowers/specs/2026-11-30-customer-ui-ux-audit-design.md`

## Global Constraints

- Nothing in `src/` changes. This pass produces findings only.
- Every finding cites a screenshot or a described interaction. Code is read only to explain a cause.
- Using tokens is never counted as a pass; judge layout, density, hierarchy, voice, trust and flow.
- Out of scope: any route under `/dashboard`, `/sell` past its guest gate, `/onboarding`, `/invite`, `/shop/transfer`, `/auth/reset-password`, `/dev/components`. Stop at the login dialog or gate sheet.
- Nessi runs at `http://localhost:3001` for this work (port 3000 belongs to another project today). Local Supabase must be up (`supabase status`).
- Seed data is local only, fictional, uses `images.unsplash.com` URLs, and is not added to `sql_paths` in `supabase/config.toml`.
- Widths: 390×844 and 1440×900 everywhere; 768×1024 on Home, Search and Listing detail only.
- Comp screenshots (Reverb and the brands) are never committed.
- American spelling in every file. Package manager is pnpm.
- Severity scale: `launch blocker`, `should fix`, `polish`. Category scale: `missing`, `broken`, `feels off`, `trust and conversion gap`.

## Review Focus

- **A photo URL that 404s** — a seeded listing with a dead Unsplash URL renders a broken image and would be reported as an app defect. Task 3 checks every URL returns 200 before the file is applied.
- **Screenshots taken before images load** — `next/image` lazy-loads below the fold, so a full-page shot can show empty wells that a person scrolling never sees. Task 1 scrolls the page to the bottom and waits for network idle before the full-page shot.
- **Dev-only chrome in the evidence** — the Next.js dev indicator and error overlay are not part of the product. Task 1 hides the dev indicator and records, rather than screenshots, any overlay.
- **Cart state leaking between runs** — a guest cart left over from a previous run makes the "empty cart" shot wrong. Task 1 uses a fresh browser context for every surface.
- **Seed applied twice** — a second run must not duplicate rows or fail. Task 3 uses fixed ids with `ON CONFLICT DO NOTHING` and is verified by applying it twice.

---

### Task 1: Capture script

**Files:**

- Create: `scripts/audit-capture.mjs`
- Modify: `package.json` (add script `"audit:capture": "node scripts/audit-capture.mjs"`, beside `smoke:shell`)
- Modify: `.gitignore` (add `/audit-captures/`)

**Interfaces:**

- Produces: CLI `pnpm audit:capture <state> [baseUrl]`, where `state` is `sparse` or `dense` and `baseUrl` defaults to `http://localhost:3001`.
- Produces: `audit-captures/<state>/<width>/<surface>--fold.png` and `--full.png`, where `<width>` is `390`, `768` or `1440`.
- Produces: `audit-captures/<state>/manifest.json`, an array of `{ surface, url, width, status, consoleErrors: string[], failedRequests: string[], overflowX: boolean, devOverlay: boolean }`.

Surfaces, in this order, with their keys:

| Key                 | URL                                                                      |
| ------------------- | ------------------------------------------------------------------------ |
| `home`              | `/`                                                                      |
| `search`            | `/search`                                                                |
| `search-query`      | `/search?q=reel`                                                         |
| `search-no-results` | `/search?q=zzzzqqq`                                                      |
| `category`          | `/category/reels`                                                        |
| `category-thin`     | `/category/watercraft`                                                   |
| `listing-active`    | `/listing/<id of first result from GET /api/listings/search>`            |
| `listing-sold`      | `/listing/a0000008-0000-4000-8000-000000000008`                          |
| `cart-empty`        | `/cart`                                                                  |
| `cart-filled`       | `/cart` after adding `listing-active` to the cart through its own button |
| `shop`              | `/shop/osprey-tackle`                                                    |
| `member`            | `/member/mara-vance`                                                     |
| `about`             | `/about`                                                                 |
| `terms`             | `/terms`                                                                 |
| `privacy`           | `/privacy`                                                               |
| `not-found`         | `/this-page-does-not-exist`                                              |

- [ ] **Step 1: Write the script.** Follow `scripts/shell-smoke.mjs` for structure (`import { chromium } from 'playwright'`, sizes array, base URL from argv). One fresh browser context per surface per width. For each: navigate, wait for network idle, hide the Next.js dev indicator with injected CSS, take the fold shot, scroll to the bottom in steps and back to the top, wait for network idle, take the full-page shot. Collect `console` messages of type `error`, `requestfailed` events and responses with status 400 or above. Set `overflowX` from `scrollWidth > clientWidth` on the document element and `devOverlay` from the presence of `nextjs-portal` content. The 768 width runs only for `home`, `search` and `listing-active`. The script exits non-zero only if a navigation throws; a 404 status is data, not a failure.

- [ ] **Step 2: Run it on the current database.**

Run: `pnpm audit:capture sparse`
Expected: exits 0, and

```bash
find audit-captures/sparse -name '*.png' | wc -l   # 70  (16 surfaces × 2 widths × 2 shots + 3 × 2 at 768)
node -e "const m=require('./audit-captures/sparse/manifest.json');console.log(m.length, m.filter(r=>r.surface==='not-found').map(r=>r.status))"   # 35 [ 404, 404 ]
```

- [ ] **Step 3: Open four shots and check them by eye** — `home` and `listing-active` at 390 and 1440, full-page. Photos are loaded below the fold, no dev indicator is visible, and `cart-empty` shows an empty cart while `cart-filled` shows one item.

- [ ] **Step 4: Commit.**

```bash
git add scripts/audit-capture.mjs package.json .gitignore
git commit -m "chore: capture script for the customer UI/UX audit"
```

### Task 2: Sparse pass

**Files:**

- Create: `audit-captures/notes-sparse.md` (git-ignored working notes)

**Interfaces:**

- Consumes: `audit-captures/sparse/` and its `manifest.json` from Task 1.
- Produces: `audit-captures/notes-sparse.md`, one entry per finding with the fields `surface`, `width`, `state`, `severity`, `category`, `evidence` (screenshot path or interaction description), `observation`, `recommendation`, `size` (`S`, `M` or `L`).

- [ ] **Step 1: Review every screenshot in `audit-captures/sparse/`,** phone first. Record findings in the format above. Read `manifest.json` and record each console error, failed request and `overflowX: true` as a finding or as noise with a reason.

- [ ] **Step 2: Drive the interactive flows by hand in a browser at 390 and again at 1440.** Search from the overlay; apply, combine and clear filters; change sort; open a listing; move through the gallery and lightbox; add to cart; remove from cart; follow every footer link; use Back after each step. Record what happens, including anything that feels slow, jumps, or loses your place.

- [ ] **Step 3: Hit every guest gate** — Save or Watch, Message seller, Make Offer, Follow, the Sell entry, and the buy or checkout control in the cart. For each, screenshot what appears and record what it promises and where the path ends. The app has no checkout route; state exactly what a guest with a full cart is told.

- [ ] **Step 4: Check the notes file** has at least one entry or an explicit "nothing found" line for every key in Task 1's surface table, plus one entry per guest gate.

### Task 3: Density seed

**Files:**

- Create: `supabase/seeds/audit-density.sql`

**Interfaces:**

- Produces: rows with fixed ids — listings `b00000NN-0000-4000-8000-0000000000NN` (NN from 01 to 70), auth users `5555000N-0000-4000-8000-00000000000N` (N from 1 to 8), shops `6666000N-0000-4000-8000-00000000000N` (N from 1 to 3).
- Produces: after applying, the local database holds 67 active listings, 12 sold, 12 members and 4 shops.

Contents, following the column lists and conventions of `supabase/seed.sql` sections 1 to 5 (auth users with the four empty-string token columns, members finished by `UPDATE`, shops plus their `slugs` rows, listings, photos, then the `cover_photo_url` backfill):

- 8 members across at least 6 US states; one has no avatar.
- 3 shops; one has no hero banner.
- 60 active listings: rods 9, reels 9, lures 8, flies 6, tackle 6, line 4, apparel 6, electronics 5, watercraft 4, other 3. Every `listing_condition` value appears at least 4 times. Prices run from $4 to $4,800. All three `shipping_paid_by` values appear.
- 10 sold listings with `sold_at` spread over the last 30 days.
- Edge cases, each on a named listing with a SQL comment saying why: a title over 110 characters, a one-photo listing, an eight-photo listing, a description over 1,500 characters, a one-line description, the $4 item, the $4,800 item, a listing with `quantity` above 1.
- Every statement ends `ON CONFLICT (id) DO NOTHING` (or the matching key for `slugs`).

- [ ] **Step 1: Collect photo URLs and check each one.** Use `images.unsplash.com/photo-…?w=1200&q=75&fm=jpg&fit=crop` URLs showing fishing gear, boats, apparel or water. Put candidates in a scratch file, one per line, and run:

```bash
while read -r u; do printf '%s %s\n' "$(curl -s -o /dev/null -w '%{http_code}' "$u")" "$u"; done < urls.txt | grep -v '^200 '
```

Expected: no output. Drop any URL that prints.

- [ ] **Step 2: Write `supabase/seeds/audit-density.sql`** to the contents above, opening with a header comment that says it is local only, applied by hand, and deliberately absent from `sql_paths`.

- [ ] **Step 3: Apply it twice and verify.**

```bash
docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 < supabase/seeds/audit-density.sql
docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 < supabase/seeds/audit-density.sql
docker exec supabase_db_nessi-web-app psql -U postgres -At -c "select status, count(*) from listings group by 1 order by 1; select count(*) from members; select count(*) from shops; select count(*) from listings where cover_photo_url is null and status in ('active','sold')"
```

Expected: both applies exit 0; output `active|67`, `sold|12`, `12`, `4`, `0`.

- [ ] **Step 4: Confirm the app serves it.**

Run: `curl -s 'http://localhost:3001/api/listings/search' | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).total))"`
Expected: `67`

- [ ] **Step 5: Commit.**

```bash
git add supabase/seeds/audit-density.sql
git commit -m "chore: local density seed for the customer UI/UX audit"
```

### Task 4: Dense pass

**Files:**

- Create: `audit-captures/notes-dense.md`

**Interfaces:**

- Consumes: the seeded database from Task 3; the capture CLI from Task 1; the notes format from Task 2.
- Produces: `audit-captures/notes-dense.md` in the same format, each entry marked `state: dense`.

- [ ] **Step 1: Capture.**

Run: `pnpm audit:capture dense`
Expected: exits 0; `find audit-captures/dense -name '*.png' | wc -l` prints `70`.

- [ ] **Step 2: Review every screenshot,** comparing each with its sparse twin. Record what density reveals: grid rhythm, card consistency across photo shapes and title lengths, pagination or load-more, filter usefulness, how Home sections hold up when full.

- [ ] **Step 3: Repeat the hand-driven flows from Task 2 Step 2** where density changes the answer: filters and sort on a full result set, paging deep and returning, the eight-photo gallery, the long-title and long-description listings, the shop with no banner, the member with no avatar, a multi-seller cart.

- [ ] **Step 4: Check the notes file** has an entry or an explicit "no change from sparse" line for every surface key.

### Task 5: Comps

**Files:**

- Create: `audit-captures/comps/` (screenshots, git-ignored) and `audit-captures/notes-comps.md`

**Interfaces:**

- Produces: `audit-captures/notes-comps.md` with two sections. `## Reverb` has one subsection per journey step (home, search and filters, category, listing detail, cart, shop page, guest prompts), each listing what the step gives a shopper and whether Nessi's equivalent has it. `## Design direction` has one subsection per brand (Scout Motors, YETI, Filson, Huckberry, Orvis) covering photography, typography, voice, motion and editorial structure, each ending with ideas Nessi could adapt.

- [ ] **Step 1: Walk Reverb** at 390 and 1440 through the journey steps above, screenshotting each into `audit-captures/comps/reverb/`. If automated browsing is blocked, stop and ask the owner to allow the Chrome session; do not work around the block.

- [ ] **Step 2: Write the Reverb section.** For each step record trust signals, price context, shipping and returns clarity, seller reputation, urgency cues and recovery from dead ends, and mark each as present, partial or absent on Nessi with a pointer to the Nessi screenshot.

- [ ] **Step 3: Visit each brand** — home plus one product or story page — at 390 and 1440, screenshotting into `audit-captures/comps/<brand>/`.

- [ ] **Step 4: Write the Design direction section.** Every idea is expressed in terms of Nessi's existing design system (its tokens, type scale, radii and voice in `docs/design/v1/`), never as "copy this".

### Task 6: Report

**Files:**

- Create: `docs/audits/2026-11-30-customer-ui-ux-audit.md`
- Modify: `docs/launch-checklist.md` (new section `## Opened by the customer UI/UX audit (2026-11-30)`)
- Create: the report page HTML in the session scratchpad, published as a private Artifact

**Interfaces:**

- Consumes: the three notes files and the screenshots from Tasks 2, 4 and 5.

- [ ] **Step 1: Merge and rank the findings.** Combine `notes-sparse.md` and `notes-dense.md`, merge duplicates (keeping both states in the entry), attach the Reverb comparison where one exists, and sort by severity, then by how many surfaces a finding touches.

- [ ] **Step 2: Write `docs/audits/2026-11-30-customer-ui-ux-audit.md`.** Sections in order: a summary of at most ten lines answering "what's missing, how does it feel, what gets this to production ready"; launch blockers; should fix; polish; the Reverb gap table; design direction; method and limits (widths, data states, what was not audited). Each finding carries the fields from Task 2. Comp screenshots are described, not embedded.

- [ ] **Step 3: Add each launch blocker to `docs/launch-checklist.md`** as an unchecked item in the new section, one or two lines each, linking to the audit file.

- [ ] **Step 4: Build and publish the report page.** Load the `artifact-design` skill first. Same content as the markdown, with Nessi screenshots beside each finding and comp screenshots beside each Reverb comparison. Publish privately and give the owner the link.

- [ ] **Step 5: Verify and commit.**

Run: `pnpm format:check`
Expected: passes.

```bash
git add docs/audits/2026-11-30-customer-ui-ux-audit.md docs/launch-checklist.md
git commit -m "docs: customer-facing UI/UX audit findings"
```
