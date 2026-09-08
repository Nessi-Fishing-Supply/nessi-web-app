# Step 2: Editorial data layer

Part of [`../2026-09-08-redesign-sp2-home-browse.md`](../2026-09-08-redesign-sp2-home-browse.md).
Contract: [`contract.md`](./contract.md).

**Produces:** the schema, RLS, seed and server queries behind Home's editorial blocks. **No UI —
nothing looks different when this stage lands.**

## Facts verified against the tree, 2026-09-08

- `public.handle_updated_at()` already exists (profiles migration) and is reused by later tables.
- Policy style is `DROP POLICY IF EXISTS` then `CREATE POLICY`, with `(SELECT auth.uid())` wrapped
  in a subselect.
- `shops` has `description`, `average_rating`, `review_count`, `total_transactions`,
  `follower_count`, `avatar_url`, `hero_banner_url`, `is_verified`, `slug`, `status`, `owner_id`.
  It has **no location column** — location lives on `listings`.
- `listings` has `sold_at`, `watcher_count`, `view_count`, `status`, `cover_photo_url`,
  `price_cents`, `shop_id`, `member_id`, `seller_id`.
- `featured` appears **zero times** in `src/types/database.ts`.
- The app runs against the **remote** Supabase project in `.env`. This project's local stack is not
  running; the service answering `localhost:54321` belongs to a different project on this machine
  and must never be targeted.

## Task 2.1: Schema migration

**Files:** create `supabase/migrations/20260908000000_add_editorial_content.sql`

- [ ] **Step 1: Write the migration**

Follow the house layout — a header comment, then numbered sections. Content:

1. **Columns.** `listings.is_featured boolean not null default false`;
   `shops.is_featured boolean not null default false`; `shops.tagline text`;
   `shops.identity_tags text[] not null default '{}'`.
2. **Table.** `maker_stories` as specified in the contract, `shop_id` referencing `shops(id)`
   `ON DELETE CASCADE`.
3. **Indexes.** Partial index on `listings (is_featured) WHERE is_featured AND status = 'active'`;
   the same shape for `shops`; `maker_stories (is_published, sort_order)`.
4. **RLS.** Enable on `maker_stories`. One policy: `SELECT` for `anon, authenticated` where
   `is_published`. **No insert, update or delete policy** — writes are service-role only, which is
   what "edited in the Supabase dashboard" means and what stops a leaked publishable key authoring
   the front page.
5. **Trigger.** `on_maker_stories_updated_at` reusing `public.handle_updated_at()`.

- [ ] **Step 2: Apply it**

Apply to the remote project through the Supabase MCP `apply_migration`. Confirm the target project
first — never the local stack on 54321.

- [ ] **Step 3: Regenerate types**

Run: `pnpm db:types`
Expected: `src/types/database.ts` gains `is_featured`, `tagline`, `identity_tags` and
`maker_stories`. Verify with `grep -c is_featured src/types/database.ts`.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations src/types/database.ts
git commit -m "feat(db): editorial content schema for the Home front door"
```

## Task 2.2: Seed

**Files:** create `supabase/migrations/20260908000001_seed_editorial_content.sql`

- [ ] **Step 1: Write it**

Idempotent, resolves rows **by lookup, never by hardcoded UUID**, so it survives a database reset
and cannot point at a row that no longer exists:

- Flag the most-watched active listing as featured.
- Flag one active shop, and give it a `tagline` and `identity_tags` if it has none.
- Insert two maker stories tied to that shop, guarded by `WHERE NOT EXISTS`.

Head the file clearly as seed and note it is safe to delete in one step.

- [ ] **Step 2: Apply and verify**

Apply, then confirm through the MCP that exactly one listing and one shop carry the flag and that
two published stories exist.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations
git commit -m "feat(db): seed editorial content so the front door has something to render"
```

## Task 2.3: Types and services

**Files:** create `src/features/editorial/types.ts`,
`src/features/editorial/services/editorial.ts`, and
`src/features/editorial/services/__tests__/editorial.test.ts`.

**Interfaces:** exactly the five functions and five types in [`contract.md`](./contract.md).

- [ ] **Step 1: Write failing tests for the fallback chain**

The fallback is the whole point of this file, so it is what the tests assert — with the Supabase
client mocked, since these are query-shape tests, not database tests:

- `getFeaturedListing` returns the flagged listing when one exists, with `derived: false`
- it falls back to the most-watched active listing when no flag is set, with `derived: true`
- it returns `null` rather than throwing when the query errors
- `getHighlightShop` skips a flagged shop with no `tagline` and falls back
- `getMakerStories` returns `[]` when the table is empty

- [ ] **Step 2: Run and watch them fail**

Run: `pnpm vitest run --no-file-parallelism "editorial"`

- [ ] **Step 3: Implement**

Server-only (`import 'server-only'`), each function try/catch to its empty value. A dead block must
never take the page down — that is the rule the fallback table in the spec encodes.

- [ ] **Step 4: Run, then gates and commit**

```bash
pnpm vitest run --no-file-parallelism "editorial"
pnpm lint && pnpm typecheck && pnpm format:check
git add src/features/editorial
git commit -m "feat(editorial): fallback-aware server queries for the Home blocks"
```

## Task 2.4: Feature documentation

- [ ] Write `src/features/editorial/CLAUDE.md`: the fallback chain, the service-role-write rule, and
      the cascade note — **if maker-story images ever become their own upload,
      `DELETE /api/auth/delete-account` must gain cleanup for them**, because DB triggers cannot
      reach the Storage API.
