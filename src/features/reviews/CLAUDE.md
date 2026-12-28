# Reviews Feature

Buyer-to-seller reviews. One review per order, written by the order's buyer once the order is
**released**, with a 1–5 star rating and optional text. Reviews are public and feed the
`average_rating` / `review_count` columns on `members` and `shops`, which the profile pages, the
listing detail seller block and Home's "Shop in focus" card read.

Design history: `docs/superpowers/specs/2026-09-04-seller-reviews-design.md`.

## Rules

- **Eligibility** — `utils/review-eligibility.ts` enforces the rule (since migration
  `20261201000600` there is no INSERT policy or grant for members: a direct Supabase API insert
  skipped moderation, so `POST /api/reviews` checks eligibility and moderation and then
  `createReviewServer` inserts with the service role): the caller is the order's `buyer_id` and `orders.status = 'released'`, and the order has no
  review yet (`reviews_one_per_order` UNIQUE on `order_id`). Released is the point the buyer has the
  gear and has accepted it (or the verification window lapsed) and funds have moved; before that
  an order can still be disputed and refunded. The accept route moves `delivered` straight to
  `released`, so a buyer who taps "Item arrived as described" can review immediately.
- **Subject** — who a review is about is never chosen by the client. The `reviews_resolve_subject`
  BEFORE INSERT trigger reads the order's listing: `shop_id` set → the shop, otherwise the seller
  member. It also snapshots `listing_id` and `listing_title` ("Bought …" on the card), forces
  `reviewer_role = 'buyer'`, and for a signed-in caller forces `created_at = now()` and
  `is_hidden = false`.
- **Aggregates** — the `on_reviews_change` trigger recomputes (never increments) the subject's
  `review_count` and `average_rating` (`round(avg, 2)`, **NULL when there are no reviews**, never 0)
  through `refresh_review_aggregates()`. Hidden reviews do not count.
- **Protected columns** — `handle_members_system_fields()` reverts any write to the member's rating
  columns, and `handle_shops_review_fields()` (new) does the same for shops, unless the transaction
  set `nessi.review_aggregates = 'on'`, which only `refresh_review_aggregates()` does. A shop owner
  can no longer PATCH their own `review_count`.
- **No edits or deletes in v1** — no UPDATE or DELETE policy. Moderation sets `is_hidden` with the
  service role.
- **Moderation** — `POST /api/reviews` runs text through `scanText(body, 'review')`: block → 422,
  redact → saved redacted and flagged, nudges pass. `moderation_flags.context` accepts `'review'`.

## Account deletion

| Who is deleted       | What happens                                                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| The reviewer (buyer) | `reviewer_id` is `ON DELETE SET NULL`. The review and its rating stay and render as **"Former Member"**, because it describes a sale that happened. |
| The order            | `order_id` is `ON DELETE CASCADE`. Orders are not deleted in practice (buyer → SET NULL, seller → RESTRICT).                                        |
| The subject member   | `on_member_delete_reviews` (AFTER DELETE) deletes reviews about them. A member with orders cannot be deleted anyway (`orders.seller_id` RESTRICT).  |
| The subject shop     | Shops are soft-deleted, so reviews stay. A hard delete fires `on_shop_delete_reviews` (AFTER DELETE).                                               |

Both subject triggers were BEFORE DELETE until migration `20261201000600`: the reviews they deleted
refreshed the aggregates on the very row being deleted, and Postgres refused the delete ("tuple to
be deleted was already modified"). AFTER DELETE, the subject is gone and the refresh updates
nothing. Verified in rolled-back transactions for a shop and a member with reviews, and for a
reviewer's account deletion (reviews kept as "Former Member", checkouts cascade).
| The reviewed listing | `listing_id` is `ON DELETE SET NULL`; `listing_title` is a snapshot, so the card still says what was bought. |

No storage objects, so nothing to add to `DELETE /api/auth/delete-account`.

## Files

| Path                           | Purpose                                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `types/review.ts`              | `Review`, `PublicReview` (reviewer first name + avatar only), `ReviewsPage`, `OrderReviewState`          |
| `validations/review.ts`        | `parseReviewInput()` — uuid order, integer 1–5, trimmed text ≤ 1,000 chars, blank → null                 |
| `utils/review-eligibility.ts`  | `getReviewEligibility()` — reason + HTTP status (404 / 403 / 409)                                        |
| `services/review-server.ts`    | Server reads (session client) and the insert (service role, after the route's checks)                    |
| `services/review.ts`           | Client fetch wrappers                                                                                    |
| `hooks/use-subject-reviews.ts` | `useInfiniteQuery`, seeded with the server-rendered first page — `['reviews','subject',t,id]`            |
| `hooks/use-order-review.ts`    | The buyer's review state for one order — `['reviews','order',id]`                                        |
| `hooks/use-create-review.ts`   | Mutation; invalidates `['reviews']`                                                                      |
| `components/reviews-section/`  | Profile section: heading with count, `RatingDisplay`, two-column cards from `md`, Load more, empty state |
| `components/review-card/`      | One review: avatar, first name or "Former Member", month/year, stars, text, "Bought <item>"              |
| `components/review-stars/`     | Static whole-star row, one labeled image                                                                 |
| `components/star-input/`       | Radio-based 1–5 picker (keyboard and screen reader native)                                               |
| `components/leave-review/`     | Order-panel entry point: "Leave a Review" → modal form; shows "Your Review" once written                 |

## API

| Method | Path                            | Auth   | Description                                                            |
| ------ | ------------------------------- | ------ | ---------------------------------------------------------------------- |
| GET    | `/api/reviews`                  | public | `?subject_type=member\|shop&subject_id=&offset=&limit=` (limit ≤ 24)   |
| POST   | `/api/reviews`                  | buyer  | `{ order_id, rating, body? }` → 201; 400 / 401 / 403 / 404 / 409 / 422 |
| GET    | `/api/reviews/order/[order_id]` | party  | `{ review, eligible }` for the order panel                             |

## Where it renders

- `/shop/[slug]` and `/member/[slug]` — rating in `ProfileHeader` (links to `#reviews`) and
  `ReviewsSection`. A member who sells only through a shop shows no personal rating; their shop
  card carries the shop's.
- `OrderDetailPanel` (`src/features/orders`) — `LeaveReview`.

## Local data

`supabase/seeds/audit-reviews.sql` (hand-applied after `audit-density.sql`) creates 39 reviews on
released orders and leaves two released orders unreviewed for the UI flow (dana@ and dev@).

## Not built yet

Seller replies, seller-to-buyer reviews, an edit window, a "new review" notification/email, and the
nessi-docs `FEATURE_TO_DOMAIN` entry for the `reviews` slug.
