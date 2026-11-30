# Customer-facing UI/UX audit — design

Date: 2026-11-30 · Status: awaiting approval

## Intent

Every route has had its redesign pass. The owner's question now is different: walk Nessi as a
shopper would, and say what is missing, how the design feels, and what stands between "a fun app"
and "production ready". This is the first of two audits. The second covers signing in, the
dashboard and shop management, and is out of scope here.

The output is findings and recommendations. Nothing in the app is fixed in this pass.

## Goals

- Observe every customer surface in a real browser, at phone and desktop widths.
- Judge design and experience (layout, density, hierarchy, voice, trust, flow), not token use.
- Measure the shopping journey against Reverb, step for step.
- Gather look-and-voice inspiration from Scout Motors, YETI, Filson, Huckberry and Orvis.
- Hand back a ranked list the owner can turn into tickets.
- Leave a capture script that can be rerun after fixes for before-and-after evidence.

## Non-goals

- Fixing anything found.
- Signed-in surfaces: dashboard, account, messages, orders, selling, shop management.
- A full WCAG audit or a performance audit. Obvious problems seen along the way are recorded;
  `/a11y-audit` remains the tool for the real thing.

## Anti-goals

- Findings derived from reading code and presented as observed. Every finding cites a screenshot or
  a described interaction. Code is read only to explain a cause after the fact.
- "It uses tokens" counted as a pass. CLAUDE.md is explicit that tokenized is not redesigned.
- Copying a comp's look. Reverb is a yardstick for what a step should accomplish; the outdoor
  brands are a source of ideas to adapt to Nessi's design system, not to imitate.

## Scope — what a customer can reach

| Surface                          | Route                                                        |
| -------------------------------- | ------------------------------------------------------------ |
| Home                             | `/`                                                          |
| Search and filters               | `/search`                                                    |
| Category                         | `/category/[slug]`                                           |
| Listing detail (active and sold) | `/listing/[id]`                                              |
| Cart (empty and filled)          | `/cart`                                                      |
| Public shop page                 | `/shop/[slug]`                                               |
| Public member page               | `/member/[slug]`                                             |
| About, Terms, Privacy            | `/about`, `/terms`, `/privacy`                               |
| Not found                        | any bad URL                                                  |
| Shell                            | top bar, bottom tab bar, footer, search overlay              |
| Guest gates                      | what appears on Save, Message, Make Offer, Sell, Buy, Follow |

The audit stops at the login dialog or gate sheet: how it looks and what it promises is in scope,
signing in is not. There is no checkout route in the app, so the audit records exactly where the
buy path ends for a guest and what they are told.

## Approaches considered

1. **Capture first, then judge — chosen by the owner.** A Playwright script screenshots every
   surface at each width in each data state; interactive flows are then driven by hand; the same
   journeys are captured on Reverb for side-by-side comparison. Slower to start, but evidence is
   consistent and the run is repeatable.
2. **Hand-driven only.** Fastest to a first finding. Rejected: nothing repeatable, thin evidence,
   comparisons from memory.
3. **Fan out to the existing audit agents.** Parallel, but the marketplace-audit agent reads code
   rather than looking at the site, which is the trap named under Anti-goals.

## How it runs

### Two data states (owner's decision)

1. **Sparse pass first**, on the database as it stands: 7 active listings, 2 sold, 1 shop,
   4 members. This is what a launch-week visitor sees, and it exercises thin and empty states.
2. **Dense pass second**, after loading about 60 more listings.

### Seeding (my calls)

- A new file, `supabase/seeds/audit-density.sql`, applied by hand to the local database. It is not
  added to `sql_paths` in `supabase/config.toml`, so `supabase db reset` returns to the sparse
  state. Local only; it never touches the hosted project.
- Same conventions as `supabase/seed.sql`: fictional content, Unsplash photo URLs (the host is
  already allowed in `next.config.mjs`), auth users created so the member trigger fires.
- Each photo URL is checked to resolve before it goes in the file.
- About 60 active listings spread across every category and condition, with a realistic price
  range, about 10 more sold, about 8 more members and 2 or 3 more shops.
- Deliberate edge cases: a very long title, a one-photo listing, an eight-photo listing, a listing
  with a long description and one with a single line, a very cheap and a very expensive item, a
  seller with no avatar, a shop with no banner.

### Capture (my calls)

- `scripts/audit-capture.mjs`, using the Playwright already in the repo, against
  `http://localhost:3001`.
- Widths: 390×844 (phone, primary) and 1440×900 (desktop). A 768 spot check on Home, Search and
  Listing detail only.
- Full-page and above-the-fold shots per surface. Output goes to a git-ignored folder,
  `audit-captures/<state>/<width>/`.
- Console errors and failed requests are logged per page alongside the shots.

### Hand-driven flows

Search from the overlay, apply and clear filters, sort, paginate or load more, open a listing,
move through the gallery and lightbox, add to cart, change and remove cart items, return to
browsing, hit each guest gate, follow footer links, land on a 404, use Back at each step.

### Comps

- **Reverb** — the same journey: home, search with filters, category, listing detail, cart, shop
  page, guest prompts. Notes cover what each step gives a shopper that Nessi's does not: trust
  signals, price context, shipping and returns clarity, seller reputation, urgency, recovery from
  dead ends.
- **Scout Motors, YETI, Filson, Huckberry, Orvis** — home plus one product or story page each.
  Notes cover photography, typography, voice, motion and editorial structure.
- If a site blocks automated browsing, fall back to the owner's Chrome session.

## Deliverables

1. **A private report page** (Artifact) with screenshots. Findings are ranked launch blocker,
   should fix, or polish, and grouped as missing, broken, feels off, or trust and conversion gap.
   Each finding carries: surface, width, data state, evidence, what Reverb does at that step where
   relevant, a recommendation, and a rough size.
2. **A design direction section** in that report: what the outdoor brands do that Nessi could
   borrow, expressed in terms of the existing design system.
3. **A markdown copy** at `docs/audits/2026-11-30-customer-ui-ux-audit.md` for ticketing. Comp
   screenshots stay in the private report and are not committed; the markdown describes them.
4. Launch-blocker findings are added to `docs/launch-checklist.md`.

## Left to the builder

- The exact listing copy, sellers and photo selection in the seed.
- The order surfaces are walked in.
- How the report page is laid out.
