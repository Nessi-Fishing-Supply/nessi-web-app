# Customer-facing UI/UX audit

Date: 2026-11-30 · Scope: everything a shopper can reach without signing in · Design:
`docs/superpowers/specs/2026-11-30-customer-ui-ux-audit-design.md`

## Summary

- **What's missing:** a way to buy. There is no checkout route and the Checkout buttons in the code
  are disabled. After that: a page that lists all gear, search that finds a reel when you type
  "reel", and any statement of buyer protection outside the footer.
- **How it feels:** on desktop, close to finished: the hero, category headers, type and voice are
  distinctive and consistent. On a phone, where most shoppers will be, it feels cramped and
  occasionally broken: three tiny cards per row, a blank photo on every one-photo listing, three
  bars stacked over the listing's buy buttons, and a checkout button squeezed into a blob.
- **What gets it to production ready:** fix the seven launch blockers below (six are small), then
  bring the listing page's trust content up to the standard `/sell` already sets for sellers.
- 7 launch blockers, 22 should-fix, 11 polish. Nothing in the app was changed by this audit.

## Status after the fix pass (2026-12-02)

Every recommendation below was implemented on 2026-12-01 and 2026-12-02. The findings tables are
left as written, as the record of what was found. An independent verifier then drove a production
build as a shopper, at 390 and 1440, in the dense data state, in two rounds.

| Status                         | Findings                                                              |
| ------------------------------ | --------------------------------------------------------------------- |
| Fixed, seen in the running app | B2–B7, T1–T9, M1–M6, F1–F7, P1–P9, P11 (38)                           |
| Built, not proven              | B1: checkout runs to the pay step; no card payment has ever been made |
| Never reproduced               | P10: a possible cause was fixed, the bug was never seen again         |

Not seen in a browser by anyone: the seller's "Mark as picked up" action (no seeded pickup order)
and the "Price drops" row on Home (no seeded price drops). One known edge remains in B4/T9: on
phone, two searches submitted back to back at script speed leave one history entry, so Back skips
the first; with a normal pause it behaves.

An independent code review of the same change found two critical and four important defects in the
new payment, hold and review code (a seller could be paid twice; an abandoned checkout took its
listings off sale indefinitely). All were fixed with tests that failed first. What that work left
open, including everything needed before taking real money, is in `docs/launch-checklist.md` under
"Opened by the audit fix pass (2026-12-02)".

Before and after captures: `audit-captures/dense-before/` and `audit-captures/dense/`.

Evidence paths are relative to `audit-captures/`, which is git-ignored. Regenerate with
`pnpm audit:capture sparse` or `pnpm audit:capture dense` (apply
`supabase/seeds/audit-density.sql` first for dense). "Sparse" is the 7-listing database; "dense"
is 67 listings.

## Launch blockers

| #   | Finding                                                                                                                                                                                                                                                                                                                                                                                                          | Where                                    | Evidence                                                                       | Recommendation                                                                                                 | Size |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ---- |
| B1  | **Nobody can buy anything.** A guest's cart offers "Sign in to check out", which opens a bare Log In sheet. There is no checkout route, and both Checkout buttons in the code are hard-disabled (`cart-page.tsx:364`, `cart-summary/index.tsx:48`). The signed-in half is read from code, not observed.                                                                                                          | Cart, all widths, both states            | `sparse/flows/390/19-gate-checkout.png`                                        | Build checkout: address, shipping, Stripe payment, confirmation. This is the feature between Nessi and launch. | L    |
| B2  | **Every one-photo listing shows a blank photo on phone and tablet.** Measured 358×0 at 390 and 720×0 at 768 on four listings; 650×520 at 1440. Two-photo listings are fine. Cause: `.gallery` gets its height from `padding-bottom`, so its content height is 0; the carousel escapes that by being absolutely positioned, and the single-photo `.slide` is not.                                                 | Listing detail, 390 and 768, both states | `sparse/flows/390/24-sold-listing.png`, `review-sparse/listing-sold@390-1.png` | Position the single-photo `.slide` absolutely with `inset: 0`, as the carousel is.                             | S    |
| B3  | **Search misses the obvious.** "reel" returned 0 of 2 reels (sparse) and 5 of 11 (dense), and the 5 include two rods. The index covers title, description, brand and model, with English stemming, so "Penn" and "reels" work; category is not in it, and nothing matches a partial word ("ree" returns unrelated items). The empty state then says: Try a broader term — "reel" finds more than a model number. | Search, all widths, both states          | `review-sparse/search-query@390-1.png`, `review-dense/search-query@390-1.png`  | Add category to the search vector; add prefix matching; never suggest the query that failed.                   | M    |
| B4  | **There is no page that lists everything for sale.** The Browse tab and Home's "See all" both land on `/search`, which shows a search box and three category tiles and no listings, at any inventory size. This is the landing state by design: results appear only once a query or filter is set, and the API already returns everything when asked.                                                            | Browse, all widths, both states          | `review-sparse/search@390-1.png`, `dense/flows/390/30-see-all.png`             | Show all active gear, newest first, on `/search` with no query. Client-side change only.                       | S    |
| B5  | **A mistyped URL gets the bare Next.js 404:** white page, no top bar, no brand, no link. Bad listing, shop and category URLs do get the branded "The one that got away." page, so only wholly unmatched paths fall through: the root layout lives inside the `(frontend)` group, and a `not-found.tsx` there only handles `notFound()` thrown within it.                                                         | Any unmatched URL                        | `sparse/390/not-found--fold.png`                                               | Add a catch-all route in `(frontend)` that calls `notFound()`, or a global not-found file.                     | S    |
| B6  | **The cart's only way forward is mangled on phone.** "Sign in to check out" wraps to four lines inside its banner and becomes a blob.                                                                                                                                                                                                                                                                            | Cart, 390                                | `review-sparse/cart-filled@390-1.png`                                          | Stack the banner on phone: text, then a full-width button.                                                     | S    |
| B7  | **Three cards per row on a phone.** Photos are about 98px, the heart covers a third of each, titles and seller names truncate ("Gulfside …"). At density this is the dominant impression of the app. Already on the launch checklist as "Listing card photo well at 3-up"; this audit confirms it at both states.                                                                                                | Home, category, search, 390              | `review-dense/category@390-1.png`                                              | Two-up below `md`, smaller heart.                                                                              | S    |

Also still blocking and already tracked: Terms and Privacy are honest placeholders
(`docs/launch-checklist.md`, "Legal pages").

## Should fix

### Trust and conversion gaps

| #   | Finding                                                                                                                                                                                                                                                                                                    | Where                | Evidence                                                | What Reverb does at this step                                                                                                       | Recommendation                                                                                             | Size |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---- |
| T1  | The seller block on a listing is a name and a link. A $4,800 boat is sold by "Hank Brewer · View profile"; his 140 sales and 4.9 rating appear nowhere on the page.                                                                                                                                        | Listing, all         | `review-dense-extra/x-listing-longdesc-4800@1440-1.png` | Name, stars, review count and city in the buy column; a fuller "About the seller" below with join year and a quick-responder badge. | Rating, sales count, location and member-since in the seller block, for members and shops.                 | S    |
| T2  | The promise that payment is held until the gear arrives exists only in the footer. Nothing on the listing or cart says what happens if the item is not as described, how returns work, or when it ships.                                                                                                   | Listing, cart, all   | `review-sparse/listing-active@390-1.png`                | A "Buyer Protection" callout right after the description, a "Payment & returns" section, and a "Protection · Secure Checkout" band. | A protection block under the buy buttons and in the cart, linking to a new "How buying works" page.        | M    |
| T3  | `/sell` explains selling beautifully. There is no buyer equivalent.                                                                                                                                                                                                                                        | Site-wide            | `sparse/flows/390/26-sell-direct.png`                   | Help Center in the header on every page.                                                                                            | "How buying works" to the same standard as `/sell`; link it from listing, cart and footer.                 | M    |
| T4  | Save, Make an offer, Message Seller and checkout all open a sheet titled "Log In" with a button labeled "Submit". No reason is given. The tab-bar gates are far better ("Sign in to see your saved gear", Sign in, Create an account, Keep browsing). Two vocabularies: Log In/Register vs Sign in/Create. | Guest gates, all     | `review-sparse/flows390-03.png`, `flows390-04.png`      | States the benefit before the ask: "Never miss a deal — save listings to get alerts if the price drops."                            | Use the contextual gate everywhere ("Sign in to save this listing"); rename Submit; one vocabulary.        | S    |
| T5  | Follow is disabled for guests: a dead gray button beside a working Message button.                                                                                                                                                                                                                         | Shop and member, all | `sparse/flows/390/13-gate-follow.png`                   | Save Shop is live and prompts sign-in.                                                                                              | Follow opens the gate.                                                                                     | S    |
| T6  | After Add to Cart, a toast appears and the button becomes an inert "In your cart". Neither offers View cart.                                                                                                                                                                                               | Listing, all         | `sparse/flows/390/09-add-to-cart-feedback.png`          | —                                                                                                                                   | "View cart" in the toast; the button becomes a link to the cart.                                           | S    |
| T7  | "132 Reviews" is a number: no stars beside it and no reviews to read anywhere a guest can reach. The bare "640" between Follow and Message has no label.                                                                                                                                                   | Shop and member, all | `review-sparse/shop@1440-1.png`                         | "Seller reviews (220)" with stars, expandable on the listing and the shop.                                                          | Show the rating; make reviews readable; label the follower count.                                          | M    |
| T8  | Home opens on one featured listing. Nothing near the top says what Nessi is or why to trust it, and no help or contact link exists anywhere.                                                                                                                                                               | Home, all            | `sparse/390/home--fold.png`                             | Category row, Help Center and a "Need Help?" chat on every page.                                                                    | One line of value proposition and three trust points under the hero; a help route (also on the checklist). | M    |
| T9  | Desktop top bar has a search icon, not a search field.                                                                                                                                                                                                                                                     | Top bar, 1440        | `review-sparse/home@1440-1.png`                         | A wide, always-visible search field is the center of the header.                                                                    | Persistent search field at `lg`.                                                                           | M    |

### Missing

| #   | Finding                                                                                                                                                                                               | Where                | Evidence                                                | Recommendation                                                                   | Size |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------- | ---- |
| M1  | Category pages have a sort menu and no filters. Search has Category, Condition, Price, Location and Free shipping.                                                                                    | Category, all        | `review-dense/category@1440-1.png`                      | Reuse the search filter set on category pages.                                   | M    |
| M2  | The cart shows a subtotal and nothing else: no shipping, no total, no quantity control (even with 4 available), no per-seller subtotal. On desktop it is one full-width column with no summary panel. | Cart, all            | `review-dense-extra/x-cart-multi@390-1.png`             | Per-seller shipping and subtotal, order total, quantity; two columns on desktop. | M    |
| M3  | Specs are Condition, Brand, Model, Category, Location. No gear attributes (length, weight, action, hand, size), no listed-on date, no watcher count although the data has one.                        | Listing, all         | `review-sparse/listing-active@1440-1.png`               | Structured attributes per category; show listed date and watchers.               | L    |
| M4  | A boat can only be added to a cart with "Shipping: calculated at checkout". No local pickup, though the Watercraft header itself says "Big to ship, worth the drive."                                 | Listing (watercraft) | `review-dense-extra/x-listing-longdesc-4800@1440-1.png` | Local pickup as a fulfillment option; show region or distance.                   | L    |
| M5  | With ten times the inventory, Home is the same page. Nothing uses depth: no price drops, most watched, under-$50 or second shop.                                                                      | Home, dense          | `review-dense/home@390-1.png`                           | Two or three merchandised rows that appear only when stock supports them.        | M    |
| M6  | A shop's listings cannot be sorted, filtered or searched.                                                                                                                                             | Shop, dense          | `review-dense-extra/x-shop-ozark@390-1.png`             | Sort and category chips within a shop.                                           | M    |

### Feels off

| #   | Finding                                                                                                                                                                                                             | Where                | Evidence                                           | Recommendation                                                                               | Size |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---- |
| F1  | Three layers pile up at the bottom of a listing on landing: the inline Add to Cart, a sticky Add to Cart bar over it, and the tab bar over "Message Seller". About a third of the screen is chrome.                 | Listing, 390         | `sparse/390/listing-active--fold.png`              | Show the sticky bar only after the inline buttons scroll away; hide the tab bar on listings. | M    |
| F2  | Shop listings render one per row at about 276px with a dead right margin, while every other grid is three-up. A ten-listing shop is a 5,700px column.                                                               | Shop, 390            | `review-dense-extra/x-shop-ozark@390-1.png`        | One grid rule across surfaces (two-up on phone).                                             | S    |
| F3  | A 145-character title sets across five lines of display serif and pushes the price under the sticky bar.                                                                                                            | Listing, 390, dense  | `review-dense-extra/x-listing-longtitle@390-1.png` | Step the title size down past about 60 characters, or clamp with expand.                     | S    |
| F4  | A sold listing still shows "$90" and "Free Shipping" as if live, then a plain "This listing has sold" box. No sold date, no mark on the photo, the heart still works, and similar items sit far below.              | Sold listing, all    | `review-sparse/listing-sold@1440-1.png`            | "Sold · date" treatment; pull similar items up under the notice.                             | S    |
| F5  | On desktop the buy column ends after the seller row and does not follow the scroll, leaving a tall empty right side. Seven photos get dots and no thumbnails. Gallery arrows use a bright blue outside the palette. | Listing, 1440        | `dense/flows/1440/35-listing-8photo-hover.png`     | Sticky buy column carrying the protection block; thumbnail rail; tokenized arrow color.      | M    |
| F6  | "Shop by category" shows exactly three tiles on phone with no peek or scroll cue; three more are off-screen and Line, Electronics, Watercraft and Other have no tile at all.                                        | Home and Browse, 390 | `review-sparse/search@390-1.png`                   | Peek the next tile or use a two-row grid; include every category with stock.                 | S    |
| F7  | The filter panel offers "Species" and "Listing Type", which the launch checklist records as no-ops in the search route. The apply button reads "Show 1 results".                                                    | Search filters, all  | probe output in `notes-dense.md` (D5)              | Remove dead filters until they work; fix the plural.                                         | S    |

## Polish

| #   | Finding                                                                                                                                                   | Where         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| P1  | "Read more" is offered on a two-line description; "Condition Details" is collapsed by default. (A long description clamps at four lines, which is right.) | Listing       |
| P2  | "More from…" and "Similar Items" headings and grids are inset about 16px further than the rest of the page; on desktop the row is clipped mid-card.       | Listing       |
| P3  | The member page is left-aligned and the shop page is centered. A member who owns a shop has no link to it.                                                | Member, shop  |
| P4  | The sort menu is shown above an empty category.                                                                                                           | Category      |
| P5  | The "Got gear that deserves another season?" band closes every page, including the cart, empty search and legal pages.                                    | Footer        |
| P6  | `GET /api/follows/status` returns 401 twice per profile page for guests. Same family as the `flags/check` item already on the checklist.                  | Shop, member  |
| P7  | The filter trigger on phone is an unlabeled funnel icon, with no active count and no removable chips on the results.                                      | Search, 390   |
| P8  | "Shop in focus" leaves its right third empty with two listings. "Recently sold" shows one row labeled "ASKED".                                            | Home          |
| P9  | The same condition reads "NWT" on grid cards and "NEW WITH TAGS" on shop cards; poor reads "PARTS".                                                       | Cards         |
| P10 | After Back to `/search` on desktop the account avatar was missing from the bar, leaving a hole (seen once).                                               | Top bar, 1440 |
| P11 | The multi-seller cart truncates titles to one line with an ellipsis.                                                                                      | Cart, 390     |

## Worth keeping

- The Home hero, the category headers and their copy ("Drags that still run smooth, sold by people
  who know what smooth means.").
- `/sell`: "Somebody is looking for the rod you stopped fishing." with fees in plain words. The
  strongest page in the app.
- Empty states with a voice: "That's everything for now. New gear lands most days." and "The one
  that got away."
- The tab-bar sign-in sheets, the search overlay with suggestions and category chips, the
  full-screen filter panel, the lightbox, the shop stats block, and cart grouping by seller.
- Desktop grids at density look finished.

## Reverb gap table

Reverb was viewed at 1440 only; its cart was seen empty.

| Step            | What Reverb gives the shopper                                                                                                      | Nessi today                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Header          | Wide persistent search, Sell, Saved, Cart, Sign Up / Log In as words, category row, Help Center                                    | Partial: search is an icon; no help link (T8, T9)                           |
| Home            | Rows built from inventory: by budget, most saved, with struck-through prices                                                       | Partial: one hero and Just listed (M5)                                      |
| Search          | Result count, related searches, a visible filter bar, Save Search, sort, numbered pages                                            | Partial: results miss category matches; Browse opens empty (B3, B4)         |
| Result card     | Status tag, title, condition in words, price drop, price, Free Shipping, "In 7 Other Carts", "Great Value"                         | Partial: price, title, seller, condition pill; no shipping or demand signal |
| Listing: buy    | Breadcrumbs, shipping cost and combined-shipping note under the price, people-have-this-in-cart, Add to Cart, Make an offer, Watch | Partial: buttons are there; no breadcrumbs or shipping detail               |
| Listing: seller | Stars, review count and city in the buy column; join year, quick-responder badge and readable reviews below                        | Absent (T1, T7)                                                             |
| Listing: trust  | Buyer Protection callout after the description; Payment & returns; Protection and Secure Checkout band; price guide; report link   | Absent on the page (T2)                                                     |
| Listing: photos | Thumbnail rail                                                                                                                     | Absent: dots only (F5); blank for one-photo listings on phone (B2)          |
| Cart            | Recently viewed under an empty cart                                                                                                | Partial: better empty copy; no totals; no checkout (B1, M2)                 |
| Shop            | Banner, Save Shop, message, quick-responder badge, listings count, in-shop search                                                  | Partial: warmer header and stats; Follow dead; no in-shop tools (T5, M6)    |
| Guest prompts   | Benefit stated before the ask                                                                                                      | Partial: tab-bar gates do; listing gates do not (T4)                        |

## Design direction

Ideas to adapt within Nessi's existing design system, not looks to copy. Scout, Filson and Orvis
were seen in full on their home pages; YETI was partly behind a pop-up and Huckberry almost wholly,
so little is claimed for either.

**Scout Motors.** Full-bleed golden-hour film with the product in a landscape. One confident
grotesk at very large sizes with a hand-drawn orange underline on key phrases. Uppercase monospace
for button labels and small tags ("1961", "EST 2022"). Heritage told as numbered artifacts on a
paper-grain ground. Short declaratives: "Scouts always come back."

- Nessi's display serif with its italic already does the job of Scout's underline. Spend it on two
  or three full-bleed editorial moments: Home, `/sell`, and the new "How buying works".
- Add a micro-label style (small caps or mono) for facts: dates, counts, conditions. The uppercase
  eyebrow ("FRESH OFF THE WATER") is the seed of it.
- `/sell` already numbers its steps ("01 List it"). Reuse that device to explain buyer protection.
- A faint paper grain on `--surface-page` would add tactility without a new color.

**Filson.** Every product on the same warm canvas backdrop, so a grid reads as one catalog. Heavy
condensed uppercase names, a one-line plain descriptor under each, a tan ground very close to
Nessi's, and red used only for price.

- Sellers' photos cannot be art-directed, but the frame can: one aspect ratio, a neutral fill
  behind letterboxed photos, a hairline inner border.
- Give the accent color one job (price and the primary action).
- At larger card sizes, an optional one-line seller's note under the title.

**Orvis.** A persistent search field with an inviting placeholder, star ratings on cards, savings
stated plainly, heritage in the page title.

- Nessi's placeholder already has voice ("Search gear, brands, sellers…"). Put it in the desktop
  bar (T9) and show shop ratings on cards.

**YETI** (partly seen). Strict tiles, and a thin progress bar with a "1 / 12" counter on carousels.

- Nessi already draws a thin progress bar under "Showing 2 of 2". Use the same device for gallery
  position on phone instead of dots.

**What they share that Nessi could take:** a photograph of a place doing emotional work at the top
of the page; one accent color with one job; a micro-typography layer for facts; and provenance and
promise stated in the chrome rather than only in the footer.

## Method and limits

An independent reviewer re-checked all seven blockers against the running app and the code. All seven reproduced; its two corrections (search already indexes brand and model; paging works) are folded in above.

- Widths: 390×844 and 1440×900 on all 16 surfaces; 768×1024 on Home, Search and Listing detail.
- Data states: sparse (7 active, 2 sold, 1 shop, 4 members) and dense (67 active, 12 sold, 4 shops,
  12 members) from `supabase/seeds/audit-density.sql`. Dense photos are stock images, 78 distinct
  across 101 photo rows, so photo variety in the dense state is slightly worse than real life.
- Interactive flows were driven by script with screenshots rather than clicked live, so problems of
  feel (jank, timing) are under-reported.
- Bad listing, shop and category URLs show the branded not-found page with an HTTP 200 status rather than 404, which matters for search engines; noted by the reviewer, not ranked.
- Not audited: anything signed in, `/sell` past its guest landing, accessibility and performance
  beyond what was plainly visible. Run `/a11y-audit` for the former.
- Pagination: not reachable from Browse (B4), but it works. With any filter set, `/search` showed 24 cards and a "Load more" button that brought it to 48.
- Desktop renderings of About, Terms and Privacy were captured but only reviewed on phone.
- Comps: see the notes above each section. Comp screenshots were not saved.
