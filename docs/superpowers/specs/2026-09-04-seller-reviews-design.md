# Seller reviews — design spec

**Status:** proposed, 2026-09-04
**Trigger:** the listing card ships a fabricated four-star rating, and both profile pages display
review and sales counts that nothing ever writes.

---

## 1. What is actually broken today

Three surfaces, one missing feature.

### 1.1 The listing card shows a rating that is not derived from anything

`src/components/indicators/reviews/index.tsx` renders five star glyphs as literal JSX — four filled,
one outline — under a comment reading `{/* Placeholder stars */}`. It accepts an `average` prop and
never reads it. `listing-card/index.tsx:76` renders `<Reviews count={0} average={0} />`.

Every listing in the marketplace therefore displays a **four-out-of-five star rating** beside the text
`0.0 (0 reviews)`. On a consumer-to-consumer marketplace a star rating is a trust signal, and this one
is invented. The "0 reviews" text does not undo what four filled stars communicate at a glance; it
contradicts it.

> **Resolved 2026-09-04 (display half only).** The component was rebuilt as
> `src/components/indicators/rating-display/` — it reads its `average`, fills to the fraction, and
> renders nothing below one review. The `<Reviews count={0} average={0} />` call was deleted from the
> listing card with no replacement, so no fabricated rating ships anywhere. The rest of this spec
> still stands: there is no reviews table, nothing writes the aggregate columns, and nothing mounts
> `RatingDisplay` yet. Section 4's "never show for fewer than 3 transactions" rule is deliberately
> **not** baked into the component — it is a policy about when a caller should mount it, and the read
> path owns it.

### 1.2 Both profile pages display counters that nothing writes

`members` and `shops` already carry `average_rating`, `review_count` and `total_transactions`.
`/member/[slug]` and `/shop/[slug]` already render "Sales" and "Reviews" stat tiles from them.

Nothing in the codebase ever writes any of those columns. A seller with twenty completed, released
orders shows **"0 Sales"** on their profile. That is not a placeholder — it is a factual claim about a
real seller, and it is wrong.

### 1.3 There is no reviews table

Zero matches for `reviews` in `src/types/database.ts`, and no migration defines one. This cannot be
fixed by wiring up existing data.

---

## 2. The good news: the groundwork exists

Two things make this materially smaller than a greenfield feature.

**The aggregate columns already exist**, on both `members` and `shops`, with the profile UI already
reading them. Adding reviews means populating columns and surfaces that are already in place, not
designing them.

**`follows` is a working template for the exact shape.** `supabase/migrations/20260326200000_create_follows.sql`
is a polymorphic member-or-shop relation with a denormalized counter maintained by a trigger:

- `target_type TEXT CHECK (target_type IN ('member','shop'))` plus `target_id UUID`
- `UNIQUE (follower_id, target_type, target_id)` to prevent duplicates
- a self-reference `CHECK` so you cannot follow yourself
- RLS: readable by everyone, writable only for your own row
- `update_follower_count()` incrementing `members.follower_count` or `shops.follower_count`

Reviews is that shape plus a value, a gate, and moderated text.

---

## 3. Four decisions to make before building

These drive the size far more than the code does.

### 3.1 Scope the review to the ORDER, not to the user pair — recommended

The instinct "each user only gets one rating" is right in spirit and wrong in mechanism. Two people
can trade repeatedly. If a review is unique per reviewer-subject pair, a repeat buyer cannot review
the second purchase, and a seller's rating stops reflecting recent behavior.

Scope it to the transaction, which is what every established marketplace does:

```
UNIQUE (order_id, reviewer_id)
```

That still gives "one rating per person per transaction", which is the anti-gaming property actually
wanted, without freezing a seller's reputation at their first sale.

### 3.2 Buyer reviews seller first; seller reviews buyer later — recommended

Buyer-to-seller is the trust signal that affects whether someone buys. Seller-to-buyer matters for
seller confidence but converts nothing, and it doubles the write UI, the notification paths and the
moderation surface.

Ship buyer-to-seller. The schema below carries `reviewer_role` from day one so adding the reverse
direction later is a migration-free change.

### 3.3 A review credits whoever sold it — member or shop

`orders.seller_id` is always a member, but the listing may carry a `shop_id`. A sale made under a shop
should build the shop's reputation, not the owner's personal one.

Resolve `subject_type` / `subject_id` at insert time from the order's listing: if
`listings.shop_id IS NOT NULL` the subject is the shop, otherwise the member. Same polymorphic pattern
as `follows`.

### 3.4 What happens when a reviewer deletes their account — needs a ruling

The root `CLAUDE.md` requires every new user-owned resource to declare its deletion behavior.

`ON DELETE CASCADE` is the codebase default and is **wrong here**. It means a seller's negative
feedback disappears when the reviewer churns, and it hands anyone a way to launder their rating.

Recommended: `ON DELETE SET NULL` on `reviewer_id`, keep the row, render it as "Deleted member". The
rating still counts toward the average, because it described a real transaction that really happened.
This requires adding reviews to the cascade documentation in `CLAUDE.md` and to
`DELETE /api/auth/delete-account`.

**This is a policy question, not a technical one, and it should be answered explicitly.**

---

## 4. Schema

```sql
CREATE TABLE public.reviews (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      UUID        NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  reviewer_id   UUID        REFERENCES public.members(id) ON DELETE SET NULL,
  reviewer_role TEXT        NOT NULL CHECK (reviewer_role IN ('buyer','seller')),
  subject_type  TEXT        NOT NULL CHECK (subject_type IN ('member','shop')),
  subject_id    UUID        NOT NULL,
  rating        SMALLINT    NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body          TEXT        CHECK (body IS NULL OR char_length(body) <= 1000),
  is_hidden     BOOLEAN     NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reviews_one_per_order_per_reviewer UNIQUE (order_id, reviewer_id)
);

CREATE INDEX reviews_subject_idx ON public.reviews (subject_type, subject_id) WHERE NOT is_hidden;
CREATE INDEX reviews_reviewer_idx ON public.reviews (reviewer_id);
CREATE INDEX reviews_order_idx    ON public.reviews (order_id);
```

`is_hidden` rather than deletion, so a moderated review stops counting toward the average without
destroying the audit trail.

### RLS

- **SELECT** — everyone, `USING (NOT is_hidden)`. Reputation is public.
- **INSERT** — authenticated, and the check is where the anti-fraud lives:

  ```sql
  WITH CHECK (
    reviewer_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND o.escrow_status = 'released'
        AND o.buyer_id = (SELECT auth.uid())
    )
  )
  ```

  A review is only possible against a real, completed, paid, released order that the reviewer was the
  buyer on. This is the entire reason to tie reviews to the escrow lifecycle, and it is what makes the
  rating mean something.

- **UPDATE** — own row only, and only within an edit window (see 5.3).
- **DELETE** — nobody. Moderation sets `is_hidden`.

### The aggregate trigger

`update_review_aggregates()` on INSERT / UPDATE / DELETE recomputes for the affected subject:

```sql
UPDATE public.members
   SET review_count   = (SELECT count(*)          FROM reviews r WHERE r.subject_type='member' AND r.subject_id = m.id AND NOT r.is_hidden),
       average_rating = (SELECT round(avg(rating)::numeric, 1) FROM reviews r WHERE ... )
 WHERE id = <subject_id>;
```

Recompute rather than increment. An increment is correct for `follower_count` because the delta is
always one; an average changes shape when a review is edited or hidden, and a drifted average is
invisible until someone notices a profile is wrong.

---

## 5. The rest of the feature

### 5.1 Fix the component (independent of everything above)

`Reviews` must read its own props.

**Fill to the fraction, do not round.** A real average lands between whole stars, and rounding 4.6 up
to five filled stars overstates it — which is the same class of mistake as the placeholder we are
removing. Render an outline row with a filled row clipped over it at `average / 5` as a percentage.

Carry `aria-label` with the real value (`"Rated 4.6 out of 5, across 45 reviews"`) on the wrapper and
`aria-hidden` on both glyph rows, since a row of star characters is meaningless to a screen reader and
would otherwise be read out as ten stars.

Add a `count === 0` branch that renders **nothing at all** rather than an empty rating.

Until reviews exist, `listing-card` should not render it. Showing nothing is honest; showing "0
reviews" is a weak negative signal; showing four stars is neither.

### 5.2 `total_transactions` is a separate, cheaper win

It needs no reviews table. A trigger on `orders` incrementing the seller's counter when
`escrow_status` becomes `released` fixes "0 Sales" on every profile in the app. Roughly half a day,
and it makes two already-built stat tiles start telling the truth.

**Worth shipping on its own, before reviews.**

### 5.3 Write path

A completed order gains a "Leave a review" action. Star input plus optional body, one screen. Editable
for 48 hours, then frozen — long enough to fix a typo or a hasty rating, short enough that a seller
cannot pressure someone into revising months later.

Body text goes through `src/libs/moderation/` on submit, exactly as messages do.

### 5.4 Read path

- Profile pages: the existing stat tiles start showing real numbers, plus a reviews list.
- Listing card: `Reviews` renders once the seller has at least one.
- Notification via `dispatchNotification` and an email via `src/features/email/` when a review lands.

### 5.5 Cross-cutting, per the root `CLAUDE.md`

- A new `src/features/reviews/` domain with its own `CLAUDE.md`.
- Add reviews to the account-deletion cascade documentation and to `DELETE /api/auth/delete-account`.
- Register the feature slug in nessi-docs `FEATURE_TO_DOMAIN` **if that repo still exists** — see the
  note below.
- Empty, loading and error states for every new surface.

---

## 6. Lift

Measured against real domains in this repo rather than estimated in the abstract:

| Domain        |   Files |     Lines | API routes | Shape                                        |
| ------------- | ------: | --------: | ---------: | -------------------------------------------- |
| `blocks`      |       8 |       239 |          1 | one relation, no counters                    |
| `watchlist`   |      11 |       387 |          2 | one relation plus a cron                     |
| `addresses`   |      12 |       745 |          2 | CRUD plus validation                         |
| **`follows`** |      15 |       661 |          4 | **polymorphic plus a counter trigger**       |
| `orders`      |      38 |      1549 |          3 | a full lifecycle state machine               |
| **reviews**   | **~20** | **~1000** |    **3–4** | follows, plus a value, a gate and moderation |

**Estimate: four to six focused days** for buyer-to-seller reviews, broken into four pieces that each
ship on their own:

| #   | Piece                                                      | Lift     | Ships value alone?                       |
| --- | ---------------------------------------------------------- | -------- | ---------------------------------------- |
| 1   | Stop the fabricated stars                                  | ~30 min  | Yes — removes a false trust signal today |
| 2   | `total_transactions` trigger                               | ~0.5 day | Yes — two stat tiles stop lying          |
| 3   | Reviews core: schema, trigger, RLS, write and read paths   | 2–3 days | Yes — the feature works                  |
| 4   | Moderation, notification, email, edit window, empty states | 1–2 days | Polish                                   |

**Why it is not bigger.** The columns exist, the profile UI that reads them exists, `follows` is a
working template for the polymorphic-plus-trigger pattern, and the escrow lifecycle already gives a
trustworthy gate for free. Most of the "track who rated whom, only once, then average it" work the
schema below describes is a single table and a single trigger function.

**Where it could grow.** Seller-to-buyer reviews roughly doubles the UI and notification surface.
Review responses (a seller replying) is a second table and a second moderation path. Per-criterion
ratings — item as described, shipping speed, communication — multiplies the write UI and the
aggregates. None of those are needed for the trust signal that is currently being faked, and all three
are cheaper to add after the core exists than to design around up front.

---

## 7. Which repository does this work live in?

**All of it lives in `Nessi-Web-App`.** Checked, because two sibling repos exist on the owner's
machine and it was not obvious whether either was still load-bearing.

| Repo            | Last commit | Commits | Stack                                                         | State                        |
| --------------- | ----------- | ------: | ------------------------------------------------------------- | ---------------------------- |
| `Nessi-Web-App` | today       |   1,216 | Next.js 16 · Supabase · Vercel · Stripe · Resend              | **active**                   |
| `Nessi-API`     | Dec 2024    |     140 | NestJS on Lambda · Cognito · TypeORM · SAM                    | dormant, clean, fully pushed |
| `Nessi-Infra`   | Oct 2024    |      35 | AWS CDK · CloudFront · Route 53 · Cognito · Lambda@Edge · SES | dormant, clean, fully pushed |

The architecture was replaced, not extended:

- The live app has **zero references** to AWS, Cognito, API Gateway or `amazonaws` anywhere in `src`,
  `package.json` or `next.config.mjs`. Its entire runtime surface is nine environment variables:
  Supabase, Stripe, Resend, a cron secret and its own URL.
- `Nessi-API` exposes three services — `auth`, `products`, `user` — against TypeORM entities. The live
  app has roughly sixteen feature domains against Supabase Postgres, under different names
  (`listings`, not `products`; `members`, not `user`). Neither old repo contains any review or rating
  entity.
- `Nessi-Infra` deploys six CDK stacks; the app is deployed by Vercel, with Vercel Cron.

Nothing in either dormant repo is reachable from the running application, and neither has uncommitted
or unpushed work, so there is nothing at risk in leaving them alone.

### Two things that are NOT settled by the above

**1. The old infrastructure may still own production DNS and the email domain.** `Nessi-Infra`'s
stacks reference `nessifishingsupply.com` directly and configure SES DKIM records for it, and five of
its six stacks touch Route 53, ACM certificates or CloudFront. Dormant source code costs nothing; a
deployed CDK stack does, and a hosted zone still answering for the production domain is load-bearing
even when nothing else in that AWS account is. Separately, the app now sends email through Resend, so
any surviving SES DKIM or SPF records on that domain are worth reconciling. **This needs a look in the
AWS console — it cannot be determined from the repositories.**

**2. `nessi-docs` does not exist on this machine.** The root `CLAUDE.md` documents a
Feature-Domain-Classification step against `nessi-docs/src/data/transforms/features.ts`, warning that
a slug missing from `FEATURE_TO_DOMAIN` is "silently excluded from all domain views". No such
directory exists anywhere under the user's home. Either it lives elsewhere, or that section of
`CLAUDE.md` points at something that was never built — and as written it will send future work
looking for a file that is not there.

GitHub-side status of all three repos is **unverified**: the `gh` CLI on this machine is
authenticated as `c-aholloway`, an account the owner has said not to use, so its 404s for `Nessi-API`,
`Nessi-Infra` and `nessi-docs` most likely mean "no access" rather than "deleted" and should not be
read as evidence either way.
