# Moderation Module

Centralized text moderation for all user-generated content. Lives in `src/libs/moderation/` — shared infrastructure, not a feature domain.

## Module Boundary

`src/libs/moderation/` must **not** import from `src/features/`. It is consumed by API routes in
`src/app/api/`. A form may import `refusal.ts` (only that file, by path): it has no server code.

## API

### `scanText(content, context): TextScanResult`

Pure function — no side effects, no DB calls. Runs the content through four checks in order:

1. **block** — `isOffensive` (`offensive.ts`) finds language from `config/blocklist.ts`. Returns `action: 'block'`, `filteredContent: null`.
2. **redact** — detects PII (phone, email, street address, credit card via Luhn). Returns `action: 'redact'`, `filteredContent` with `[removed]` substitutions.
3. **nudge_off_platform** — detects attempts to move the transaction outside Nessi (e.g., "PayPal", "text me"). Returns `action: 'nudge_off_platform'`.
4. **nudge_negotiation** — detects informal price negotiation (e.g., "would you take $X"). Returns `action: 'nudge_negotiation'`.
5. **pass** — no match. Returns `action: 'pass'`, `filteredContent` is the original string.

`context` is one of `'listing' | 'member' | 'shop' | 'message' | 'review'` and is passed through to the result for caller use.

### What is refused, and how it is matched

| List (`config/blocklist.ts`)                           | Refused in                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `EXPLICIT_BLOCKLIST` — slurs                           | everywhere                                                                                  |
| `BLOCKED_PHRASES` — sexual, trafficking, hate, threats | everywhere                                                                                  |
| `PROFANITY` — swearing and crude words                 | listings, shops, profiles, reviews. **Not messages**: a buyer may swear about a broken reel |

Matching undoes disguises first: look-alike digits and symbols (`s3x`, `$lave`), stretched letters,
spaced-out letters, stars, accents and invisible characters. List each word once, in plain letters.

**Fishing owns a lot of rude-looking words** (Sexy Shad, Sex Dungeon, slave cylinder, fish porn,
White Power Pro braid). Prefer a phrase to a bare word, put an honest use that contains a refused
word in `ALLOWED_PHRASES`, and add both sides to `__tests__/text-filter.test.ts`.

It is a word filter: it cannot judge pictures, other languages or a polite sentence with a bad
meaning. Member reports cover those.

### `findRefusedField(fields, { labels, context, memberId, sourceId }): string | null`

What a route calls. Checks every labeled field (strings, lists, attribute objects), logs the flag,
and returns the message to answer with at status **422**. The client shows it through
`refusalMessage(error)` (`src/libs/fetch-error.ts`); never replace it with "try again".

### `refusalFor(value, label, context): string | null`

The same check with no logging, for a form to say it beside the field while the person types. The
listing schemas (`src/features/listings/validations/listing.ts`) run it on the title, description,
item details and pickup city, so neither wizard moves past refused text. The route still asks again
on save, and is the only place that records it. `POST /api/listings/search-suggestions` uses it to
forget an offensive search: those terms are offered to everyone.

### `logModerationFlag(params): Promise<void>`

Server-side only. Inserts a row into `moderation_flags` using the admin client. Fire-and-forget — errors are swallowed and logged to console. Only called for `block` and `redact` actions (not nudges).

## Database Schema

### `moderation_flags` table

| Column             | Type        | Constraints                                               |
| ------------------ | ----------- | --------------------------------------------------------- |
| `id`               | UUID        | PK, `gen_random_uuid()`                                   |
| `member_id`        | UUID        | NOT NULL, FK `members(id) ON DELETE CASCADE`              |
| `context`          | TEXT        | NOT NULL — `'listing'`, `'member'`, `'shop'`, `'message'` |
| `action`           | TEXT        | NOT NULL — `'block'` or `'redact'`                        |
| `original_content` | TEXT        | NOT NULL                                                  |
| `filtered_content` | TEXT        | NULL — post-redaction content when applicable             |
| `source_id`        | UUID        | NULL — ID of the source record (listing, message, etc.)   |
| `created_at`       | TIMESTAMPTZ | NOT NULL, DEFAULT `now()`                                 |

RLS: insert via service role only (admin client). No user-facing reads.

## Integration Points

| Route                                              | Context     | block                       | redact                          | nudge                                                                           |
| -------------------------------------------------- | ----------- | --------------------------- | ------------------------------- | ------------------------------------------------------------------------------- |
| `POST /api/listings` / `PUT /api/listings/[id]`    | `'listing'` | 422 error, reject save      | save redacted content, log flag | treated as `pass` — content saved as-is                                         |
| `POST /api/members/profile`                        | `'member'`  | 422 error                   | save redacted content, log flag | treated as `pass`                                                               |
| `PATCH /api/shops/[id]/profile`                    | `'shop'`    | 422 error                   | save redacted content, log flag | treated as `pass`                                                               |
| `POST /api/messaging/threads/[thread_id]/messages` | `'message'` | 422 error, message not sent | save redacted content, log flag | insert a system nudge message into the thread, still deliver the user's message |
| `POST /api/reviews`                                | `'review'`  | 422 error, review not saved | save redacted content, log flag | treated as `pass`                                                               |

Block only, through `findRefusedField`: `PATCH /api/listings/[id]/status` (anything going live, so
an old draft is checked too), `POST /api/shops`, `POST /api/shops/slug` and `POST /api/auth/register`
(names). Listings are checked in every field a buyer reads
(`src/features/listings/constants/moderated-fields.ts`), not only the title and description.

### Nudge behavior in messaging

When `action` is `nudge_off_platform` or `nudge_negotiation`, the API route inserts a system message (type `'system'`) into the thread with `NUDGE_OFF_PLATFORM` or `NUDGE_NEGOTIATION` as the content. The user's original message is still persisted.

## Constants

- `EXPLICIT_BLOCKLIST`, `BLOCKED_PHRASES`, `PROFANITY`, `ALLOWED_PHRASES` — see above
- `NUDGE_OFF_PLATFORM` — user-facing string for off-platform nudge system messages
- `NUDGE_NEGOTIATION` — user-facing string for negotiation nudge system messages
