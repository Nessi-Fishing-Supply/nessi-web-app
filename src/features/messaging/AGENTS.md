# Messaging Feature

Real-time messaging between buyers and sellers. Supports inquiry threads on listings, direct member-to-member messages, offer negotiations, and custom gear requests. Messages pass through a safety filter before delivery.

## Overview

A buyer initiates a thread (typically on a listing) and exchanges messages with the seller. Threads are typed (`inquiry`, `direct`, `offer`, `custom_request`) and each has a status (`active`, `archived`, `closed`). Each thread has two or more participants with roles (`buyer`/`seller` or `initiator`/`recipient`). Messages within a thread can be plain text, system events, or structured nodes (offer, custom request, listing preview, nudge).

The safety filter (`utils/safety-filter.ts`) intercepts outgoing message content before persistence, blocking explicit language, redacting PII, and nudging users who attempt off-platform dealing or price negotiation outside the offer flow.

## Database Schema

### `message_threads` table

| Column                 | Type        | Constraints                                         |
| ---------------------- | ----------- | --------------------------------------------------- |
| `id`                   | UUID        | PK, `gen_random_uuid()`                             |
| `type`                 | ENUM        | NOT NULL — `thread_type` enum                       |
| `status`               | ENUM        | NOT NULL, DEFAULT `'active'` — `thread_status` enum |
| `listing_id`           | UUID        | NULL, FK `listings(id) ON DELETE SET NULL`          |
| `last_message_at`      | TIMESTAMPTZ | NULL — updated on each new message                  |
| `last_message_preview` | TEXT        | NULL — truncated preview of the last message        |
| `created_at`           | TIMESTAMPTZ | NOT NULL, DEFAULT `now()`                           |
| `updated_at`           | TIMESTAMPTZ | NOT NULL, DEFAULT `now()`                           |

### `message_thread_participants` table

| Column         | Type        | Constraints                                                             |
| -------------- | ----------- | ----------------------------------------------------------------------- |
| `id`           | UUID        | PK, `gen_random_uuid()`                                                 |
| `thread_id`    | UUID        | NOT NULL, FK `message_threads(id) ON DELETE CASCADE`                    |
| `member_id`    | UUID        | NOT NULL, FK `members(id) ON DELETE CASCADE`                            |
| `context_type` | ENUM        | NOT NULL — `participant_context_type` enum                              |
| `context_id`   | UUID        | NOT NULL — member_id (for member context) or shop_id (for shop context) |
| `role`         | ENUM        | NOT NULL — `participant_role` enum                                      |
| `unread_count` | INTEGER     | NOT NULL, DEFAULT `0`                                                   |
| `joined_at`    | TIMESTAMPTZ | NOT NULL, DEFAULT `now()`                                               |

**Constraints:**

- `UNIQUE (thread_id, user_id)` — one participant row per member per thread

### `messages` table

| Column             | Type        | Constraints                                           |
| ------------------ | ----------- | ----------------------------------------------------- |
| `id`               | UUID        | PK, `gen_random_uuid()`                               |
| `thread_id`        | UUID        | NOT NULL, FK `message_threads(id) ON DELETE CASCADE`  |
| `sender_id`        | UUID        | NOT NULL, FK `members(id) ON DELETE CASCADE`          |
| `type`             | ENUM        | NOT NULL — `message_type` enum                        |
| `content`          | TEXT        | NULL — plain text body                                |
| `metadata`         | JSONB       | NULL — structured payload for node types              |
| `is_filtered`      | BOOLEAN     | NOT NULL, DEFAULT `false` — safety filter applied     |
| `original_content` | TEXT        | NULL — pre-filter content (PII redaction audit trail) |
| `edited_at`        | TIMESTAMPTZ | NULL                                                  |
| `created_at`       | TIMESTAMPTZ | NOT NULL, DEFAULT `now()`                             |

### Database Enums

| Enum                       | Values                                                                                                |
| -------------------------- | ----------------------------------------------------------------------------------------------------- |
| `thread_type`              | `'inquiry'`, `'direct'`, `'offer'`, `'custom_request'`                                                |
| `thread_status`            | `'active'`, `'archived'`, `'closed'`                                                                  |
| `participant_context_type` | `'member'`, `'shop'`                                                                                  |
| `participant_role`         | `'buyer'`, `'seller'`, `'initiator'`, `'recipient'`                                                   |
| `message_type`             | `'text'`, `'system'`, `'offer_node'`, `'custom_request_node'`, `'listing_node'`, `'nudge'`, `'image'` |

### RLS Policies and who writes

Reads go through one definition, `public.can_access_thread(thread_id)` (migration
`20261203000200_messaging_offers_repair.sql`, tightened in `20261203000800` §3): the reader is the
member on a `member` participant row, or holds the **Messaging** permission (view) in the shop of a
`shop` participant row (the shared shop inbox). Being the member named on a shop participant row
grants nothing by itself; a Contributor (no Messaging) reads no shop conversation. Realtime
`postgres_changes` applies the same SELECT policies. New-message notifications for a shop go only
to its staff with Messaging. Threads, **every participant row** of
those threads, messages and message photos are readable through it — and nothing of a thread the
reader is not in. Before it, participants were readable only row by row by their own member, so the
other side of every conversation came back as "Unknown" and new-message notifications found no one
to notify (audit SB-B2).

**Writes run with the service role** (`createAdminClient`) inside `messaging-server.ts` /
`offers-server.ts`, after the function or route has authorized the caller. Members have no write
grant at all on messages, threads, participants or offers (`20261203000800` §4). `POST
/messages` accepts only `text` (anything else is 400); photos go through `/upload`; `system`,
`nudge`, `offer_node`, `listing_node` and `custom_request_node` are written only by server code. A route never lets the body decide
who is in a thread or as whom — `POST /api/messaging/threads` derives participants, roles and shop
context from the listing or shop (audit SB-B1: every member-started thread used to 500).

### Storage

| Bucket           | Path Pattern                                   | Purpose                   |
| ---------------- | ---------------------------------------------- | ------------------------- |
| `message-images` | `threads/{thread_id}/{message_id}/{uuid}.webp` | Image attachments in chat |

The bucket is **private** (`20261203000800` §7). A message stores each photo's storage `path`
(`StoredImageAttachment`); readers get short-lived signed URLs (`MESSAGE_IMAGE_URL_TTL_SECONDS`,
30 minutes) from `services/message-images-server.ts` (`signMessageImages`), applied by
`getMessagesServer` and `createMessageServer` to messages the reader may already read. Rows from
before stored a public `url`; the migration rewrote them to `path`, and `messageImagePath` still
reads an old URL. A Realtime image row carries only paths, so `useRealtimeMessages` refetches
instead of rendering it. `next.config.mjs` allows `/storage/v1/object/sign/**`.

## Participant Context Model

Each thread participant has a `context_type` (`'member'` or `'shop'`) and `context_id` that determines which identity they represent:

- **Member context:** `context_type='member'`, `context_id={member_id}`. The participant acts as their personal identity.
- **Shop context:** `context_type='shop'`, `context_id={shop_id}`. The participant acts as a shop. All shop members with messaging permission share the inbox. The `member_id` column still tracks the human user who created the thread (for auth fallback).

### Inbox Filtering

- Member inbox: threads where `context_type='member' AND member_id=auth.uid()`
- Shop inbox: threads where `context_type='shop' AND context_id={shopId}` (API verifies user is shop member with messaging permission via `requireShopPermission`)

### Display Identity Resolution

- `context_type='member'` → join `members` table for name/avatar
- `context_type='shop'` → join `shops` table for shop_name/avatar

### Mark Read

Shop threads have one participant row shared across all shop members. Marking read for one marks read for all (shared inbox model).

## Types

**`src/features/messaging/types/thread.ts`**

| Type                     | Description                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| `MessageThread`          | Database Row type from `message_threads` table                                                      |
| `MessageThreadInsert`    | Insert type — omits `id`, `created_at`, `updated_at`, `last_message_at`, `last_message_preview`     |
| `ThreadType`             | `'inquiry' \| 'direct' \| 'offer' \| 'custom_request'`                                              |
| `ThreadStatus`           | `'active' \| 'archived' \| 'closed'`                                                                |
| `ThreadParticipant`      | Database Row type from `message_thread_participants` table                                          |
| `ParticipantRole`        | `'buyer' \| 'seller' \| 'initiator' \| 'recipient'`                                                 |
| `ThreadWithParticipants` | `MessageThread` joined with participants (including member name/avatar) + `my_unread_count`         |
| `CreateThreadResult`     | `{ thread: ThreadWithParticipants; existing: boolean }` — signals duplicate detection to API routes |

**`src/features/messaging/types/message.ts`**

| Type                   | Description                                                                                           |
| ---------------------- | ----------------------------------------------------------------------------------------------------- |
| `Message`              | Database Row type from `messages` table                                                               |
| `MessageInsert`        | Insert type — omits `id`, `created_at`, `edited_at`, `is_filtered`, `original_content`                |
| `MessageType`          | `'text' \| 'system' \| 'offer_node' \| 'custom_request_node' \| 'listing_node' \| 'nudge' \| 'image'` |
| `MessageWithSender`    | `Message` joined with sender `{ id, first_name, last_name, avatar_url }`                              |
| `ImageAttachment`      | `{ url: string; width: number; height: number; alt?: string }`                                        |
| `ImageMessageMetadata` | `{ images: ImageAttachment[] }` — stored in `messages.metadata` for `type: 'image'` messages          |

## Services

### Server (`src/features/messaging/services/messaging-server.ts`)

Reads use `@/libs/supabase/server` (cookie-based auth, user JWT, so RLS applies); writes use the admin
client after `canAccessThread()` (any participant row visible to the caller) or the route's own
checks. Called by API route handlers only. `createMessageServer({ trusted: true })` skips the access
check for the session-less offer-expiry cron only.

| Function               | Signature                                                                | Description                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `getThreadsServer`     | `(userId) => Promise<ThreadWithParticipants[]>`                          | List all threads where the user is a participant                                                                                           |
| `getThreadByIdServer`  | `(userId, threadId) => Promise<ThreadWithParticipants>`                  | Fetch a single thread; throws if user is not participant                                                                                   |
| `createThreadServer`   | `(params) => Promise<CreateThreadResult>`                                | Create thread + insert participant rows; returns `{ thread, existing }` for duplicate detection                                            |
| `getMessagesServer`    | `(userId, threadId, cursor?, limit?) => Promise<{messages, nextCursor}>` | Paginated messages with cursor; newest-first                                                                                               |
| `createMessageServer`  | `(params) => Promise<MessageWithSender>`                                 | Insert message; updates thread metadata + unread counts. Accepts optional `isFiltered` and `originalContent` for safety filter audit trail |
| `markThreadReadServer` | `(userId, threadId) => Promise<void>`                                    | Reset `unread_count` to 0 and set `last_read_at` to now for the user's participant row                                                     |
| `archiveThreadServer`  | `(userId, threadId) => Promise<void>`                                    | Set `thread_status = 'archived'`                                                                                                           |
| `getUnreadCountServer` | `(userId) => Promise<number>`                                            | Sum of `unread_count` across all active participant rows                                                                                   |

### Client (`src/features/messaging/services/messaging.ts`)

Thin `fetch` wrappers using `@/libs/fetch` (`get`, `post`, `patch`). Called by Tanstack Query hooks.

| Function         | Signature                                                         | HTTP                                                        | Returns                                                                     |
| ---------------- | ----------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------- |
| `getThreads`     | `(type?: ThreadType) => Promise<ThreadWithParticipants[]>`        | `GET /api/messaging/threads`                                | `ThreadWithParticipants[]`                                                  |
| `getThread`      | `(threadId: string) => Promise<ThreadWithParticipants>`           | `GET /api/messaging/threads/{threadId}`                     | `ThreadWithParticipants`                                                    |
| `createThread`   | `(data: { type, participantIds, roles, listingId?, shopId? })`    | `POST /api/messaging/threads`                               | `ThreadWithParticipants` (409 treated as success — returns existing thread) |
| `getMessages`    | `(threadId: string, cursor?: string)`                             | `GET /api/messaging/threads/{threadId}/messages?cursor=...` | `{ messages: MessageWithSender[]; nextCursor: string \| null }`             |
| `sendMessage`    | `(threadId: string, content: string, type?: MessageType)`         | `POST /api/messaging/threads/{threadId}/messages`           | `MessageWithSender`                                                         |
| `markThreadRead` | `(threadId: string) => Promise<{ success: boolean }>`             | `PATCH /api/messaging/threads/{threadId}/read`              | `{ success: boolean }`                                                      |
| `archiveThread`  | `(threadId: string) => Promise<{ success: boolean }>`             | `PATCH /api/messaging/threads/{threadId}/archive`           | `{ success: boolean }`                                                      |
| `getUnreadCount` | `() => Promise<{ count: number }>`                                | `GET /api/messaging/unread-count`                           | `{ count: number }`                                                         |
| `uploadImages`   | `(threadId: string, files: File[]) => Promise<MessageWithSender>` | `POST /api/messaging/threads/{threadId}/upload`             | `MessageWithSender` with `type: 'image'` and image metadata                 |

## Hooks

Tanstack Query hooks live in `src/features/messaging/hooks/`.

### Query Hooks

| Hook                        | Query Key                                           | Description                                                                                                                                                     |
| --------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useThreads(type?)`         | `['messages', 'threads', type ?? null, contextKey]` | List threads for the identity acted as; optional `ThreadType` filter. Context-keyed because `/dashboard/messages` prefetches the member's threads on the server |
| `useThread(threadId)`       | `['messages', 'threads', threadId]`                 | Single thread with participants; disabled when `threadId` is falsy                                                                                              |
| `useMessages(threadId)`     | `['messages', 'threads', threadId, 'messages']`     | `useInfiniteQuery` with cursor-based pagination; disabled when `threadId` is falsy                                                                              |
| `useUnreadCount(enabled?)`  | `['messages', 'unread-count']`                      | Total unread count; no polling — driven by `useRealtimeUnreadCount` Supabase Realtime subscription; pass `enabled=false` for unauthenticated                    |
| `useOffer(offerId)`         | `['messages', 'offers', offerId]`                   | Single offer with listing/buyer/seller details; disabled when `offerId` is falsy                                                                                |
| `useThreadOffers(threadId)` | `['messages', 'offers', 'thread', threadId]`        | Every offer in a thread. Offer bubbles and the thread header render status, expiry and actions from these rows, never the message snapshot                      |

### Realtime Hooks

| Hook                                    | Description                                                                                                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useRealtimeMessages(threadId, userId)` | Subscribes to new messages on a thread via Supabase Realtime. Prepends incoming messages to the `useMessages` infinite query cache, deduplicating against optimistic inserts. |
| `useTypingIndicator(threadId, userId)`  | Broadcasts and receives typing presence on a thread channel. Returns `{ startTyping, isOtherTyping }`. Typing state auto-clears after 3 seconds of inactivity.                |
| `useOnlineStatus(userId)`               | Broadcasts and tracks online presence for a member. Updates `last_seen_at` on disconnect.                                                                                     |
| `useRealtimeUnreadCount(userId)`        | Subscribes to `message_thread_participants` changes for the current user and invalidates the `['messages', 'unread-count']` query key when unread counts change.              |

### Mutation Hooks

| Hook                                                         | Optimistic Update                                                         | Invalidates                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `useSendMessage({ threadId, onSuccess?, onError? })`         | Prepends message to first page of infinite query cache                    | `['messages', 'threads', threadId, 'messages']` + `['messages', 'threads']` |
| `useSendImages({ threadId, onSuccess?, onError? })`          | Prepends optimistic image message to first page of infinite query cache   | `['messages', 'threads', threadId, 'messages']` + `['messages', 'threads']` |
| `useCreateThread({ onSuccess?, onError? })`                  | None (navigates to new thread)                                            | `['messages', 'threads']`; 409 treated as success                           |
| `useMarkRead()`                                              | Sets `my_unread_count` to 0 across all thread list cache variants         | `['messages', 'threads']` + `['messages', 'unread-count']`                  |
| `useCreateOffer({ onSuccess?, onError? })`                   | None                                                                      | `['messages', 'offers']` + `['messages', 'threads']`                        |
| `useOfferActions({ offerId, onSuccess?, onError? }).accept`  | Sets offer status to `'accepted'`; reverts on error                       | `['messages', 'offers', offerId]` + `['messages', 'threads']`               |
| `useOfferActions({ offerId, onSuccess?, onError? }).decline` | Sets offer status to `'declined'`; reverts on error                       | `['messages', 'offers', offerId]` + `['messages', 'threads']`               |
| `useOfferActions({ offerId, onSuccess?, onError? }).counter` | Sets offer status to `'countered'`; writes new offer to its own cache key | `['messages', 'offers', offerId]` + `['messages', 'threads']`               |

## Components

### MessageButton

**File:** `src/features/messaging/components/message-button/index.tsx`

Reusable `'use client'` button for initiating direct message threads from server-rendered pages (member profile, shop profile). Props: `{ participantId: string; participantName: string; className?: string }`. Encapsulates the auth gate (guests get the shared login modal via `useAuthModalStore.getState().openLogin()`, never a toast), the `useCreateThread` call with `type: 'direct'`, and navigation to `/dashboard/messages/{thread.id}`. Shows `aria-busy` during the pending state.

### TypeBadge

**File:** `src/features/messaging/components/type-badge/index.tsx`

Small colored pill displaying the thread type. Wraps the `Pill` component with thread-type-specific color mapping: inquiry=primary (blue), offer=warning (amber), direct=default (gray), custom_request=secondary (purple). Props: `{ type: ThreadType }`.

The labels are the member's words, the same ones the inbox tabs use: `inquiry` reads "Question", `custom_request` reads "Request", `offer` reads "Offer". A row never shows the badge for a `direct` thread: a person-to-person conversation needs no label.

### ThreadList / ThreadRow

**Files:** `src/features/messaging/components/thread-list/index.tsx`, `thread-row.tsx`

Thread list container and individual thread row for the `/messages` inbox page. ThreadList wraps threads in semantic `<ul>`/`<li>`. ThreadRow displays avatar, name (bold if unread), TypeBadge, message preview (truncated), relative timestamp, and unread dot indicator. Each row links to `/messages/{thread_id}`.

Row anatomy (2026-12-28): a 48px avatar, then up to three lines on one grid. Line 1 is the name, the TypeBadge and the time pushed to the right edge; line 2 is the listing title (absent on a direct thread); line 3 is the preview with the unread dot at its right edge. Unread is the dot plus the name in the bold weight and the preview in the primary ink. The open conversation (`activeThreadId`) sits on `--surface-sunken` with a brand edge and carries `aria-current="page"`.

### InboxPanel

**File:** `src/features/messaging/components/inbox-panel/index.tsx`

The inbox column: the "Messages" title, the conversation-type `Tabs` (with unread counts) and the `ThreadList`, with its loading, error and empty states. One component for `/dashboard/messages` and for the column beside an open conversation, so the title, the tab rail and the rows stay in the same place when a conversation opens. Props: `{ activeThreadId?: string, headingLevel?: 1 | 2 }` (the inbox page's title is the `<h1>`; beside a conversation it is an `<h2>`). It takes no `className`: the page wraps it in its own column element, which owns the width and when the column shows.

### CollapsibleHeader

**File:** `src/features/messaging/components/collapsible-header/index.tsx`

Thread context header that collapses to a slim bar on scroll. Props: `{ thread: ThreadWithParticipants, currentUserId: string, offer?: OfferWithDetails, onAcceptOffer?, onCounterOffer?, onDeclineOffer?, isOfferPending?: boolean, isCollapsed: boolean, onToggle: () => void }`. Renders thread-type-specific context: inquiry threads show a listing reference card, offer threads show an OfferBubble with accept/counter/decline actions, direct threads show participant info. When collapsed, renders a slim bar with TypeBadge and the other participant's name.

### ComposeBar

**File:** `src/features/messaging/components/compose-bar/index.tsx`

Message input bar at the bottom of the thread view. Props: `{ threadId: string, disabled?: boolean }`. Features an auto-expanding textarea that grows with content, Enter to send, and Shift+Enter for a newline. Calls `useSendMessage` internally and clears the input on successful send. The `+` action menu includes "Send Photo" (opens file picker for up to 4 images) and "Make an Offer" (for inquiry threads). Selected images show in an `ImagePreviewStrip` above the compose bar with client-side validation (MIME type, 5MB limit, max 4 files).

### ImagePreviewStrip

**File:** `src/features/messaging/components/image-preview-strip/index.tsx`

Horizontal thumbnail strip shown above the compose bar when images are selected for sending. Props: `{ files: File[], onRemove, onSend, isPending, maxFiles? }`. Displays thumbnails via `URL.createObjectURL` (cleaned up on unmount), per-image remove buttons, count indicator (e.g., "2/4"), and a send button. Returns `null` when no files are selected.

### MessageNode

**File:** `src/features/messaging/components/message-node/index.tsx`

Handles non-bubble message types. Props: `{ message: MessageWithSender }`. System messages (`message_type = 'system'`) render as centered muted text. Nudge messages (`message_type = 'nudge'`) render as an `InlineBanner` with contextual guidance. See also `listing-node.tsx` and `image-node.tsx` in the same directory.

### ImageNode

**File:** `src/features/messaging/components/message-node/image-node.tsx`

Inline image grid for `type: 'image'` messages. Props: `{ images: ImageAttachment[], onImageClick: (index) => void }`. Renders 1-4 images in an adaptive grid (1=full width, 2=side by side, 3-4=2x2). Uses `next/image` with `fill` and `object-fit: cover`. Each image is a clickable button that triggers the lightbox.

### PhotoViewer (shared)

**File:** `src/components/layout/photo-viewer/index.tsx`

Full-screen photo viewer, shared with the listings domain — the private `image-lightbox/` was retired in Phase 0. Props: `{ items: PhotoViewerItem[], isOpen, onClose, initialIndex?, label?, returnFocusTo? }` — there is deliberately **no `title` prop**: the consumer builds each photo's `alt` and the dialog's `label` itself. Native scroll-snap swipe and mouse drag (`@/components/media/snap-carousel`, no carousel library). A swipe **stops at the first and last photo by design** (looping by swipe would need cloned slides; `overscroll-behavior-x: contain` means the end is a hard stop, never a rubber-band or a browser back gesture), while the 44px prev/next buttons and the document-level arrow keys wrap. An image counter (hidden for a single photo). Zoom is `usePhotoZoom` (Pointer Events, math in `zoom-math.ts`): two-finger pinch 1x–4x around the midpoint, one-pointer pan clamped to the photo's edges, double tap / double click toggles 1x / 3x at the tap point, `+` / `-` / `0` from the keyboard, reset on photo change and on close; Safari's `gesturestart` is cancelled while open so a pinch never zooms the page. focus trap, Escape to close, and body scroll lock. It resets its index on every open, so no remount `key` is needed at the call site.

### ListingNode

**File:** `src/features/messaging/components/message-node/listing-node.tsx`

Compact inline listing card rendered when `message_type = 'listing_node'`. Props: `{ metadata: { listing_id?, title?, price_cents?, image_url?, status? } | null }`. Displays a thumbnail, listing title, formatted price, and a link to the listing detail page. Handles null/missing metadata gracefully.

### MessageThread

**File:** `src/features/messaging/components/message-thread/index.tsx`

Full production chat thread UI. Props: `{ messages: MessageWithSender[], currentUserId: string, className? }`. Renders each message according to its type: plain text as chat bubbles (sender right, receiver left), system/nudge messages via `MessageNode`, `listing_node` messages via `ListingNode`, `offer_node` messages via `OfferBubble`, and `image` messages via `ImageNode` with the shared `PhotoViewer`. Inserts date separator labels between messages from different calendar days. Has `role="log"` and `aria-live="polite"` for screen reader announcements, and a name: `label` ("Messages with Priya Nair", passed by the thread page; "Messages" when omitted).

Messages are grouped into **runs** (2026-12-28): consecutive bubbles from one person within five minutes of each other, on the same day. A run shows the sender's avatar once (beside its last bubble), one time under its last bubble (with "Read" for the viewer's own last message), a 2px gap inside the run and 12px between runs, and the tail corner only on the run's last bubble. Received bubbles are flat on `--surface-sunken`, sent ones on `--fill-primary`; every bubble, photo grid, offer card and filter note shares `--radius-400`. A filtered message's note (`redactionNote`) is a warning-tinted line with a shield under the sender's own bubble.

### OfferBubble

**File:** `src/features/messaging/components/offer-bubble/index.tsx`

Inline offer display rendered inside the message thread when `message_type = 'offer_node'`. Handles all five offer statuses: `pending`, `accepted`, `declined`, `countered`, and `expired`. Displays offer amount, status badge, and buyer/seller context. Accept/counter/decline action buttons are shown to the seller when status is `pending`. Accepts an `isPending` prop (used for `aria-busy`) to indicate an in-flight offer action.

Card anatomy (2026-12-28): eyebrow ("Offer" / "Counter-Offer") with the status as a `Pill` at the right (the focus target after an answer is the `<p>` that holds it); the amount with a "N% Off" chip and "Listed at $X"; a clock line ("Expires in …" / "Price held for …"); then, under a rule, whose turn it is: a line for the side that waits, or the answers as shared `Button`s on one row (Accept primary, Counter ghost, Decline danger outline, `aria-label="Decline Offer"`). Only a **live** offer (pending, or accepted and not yet resolved) wears the DS orange border; an answered, expired or used one takes a hairline and the secondary ink so it recedes. The card has one width in the thread (`--dimension-md`, capped by the bubble column).

### TypingIndicator

**File:** `src/features/messaging/components/typing-indicator/index.tsx`

Animated "is typing" indicator shown below the message area when the other participant is actively typing. Props: `{ name: string }`. Renders three animated dots with the participant's first name. Uses `role="status"` and `aria-live="polite"`.

### ConnectionStatus

**File:** `src/features/messaging/components/connection-status/index.tsx`

Connection state banner displayed at the top of the message area. Props: `{ status: 'connected' | 'disconnected' | 'hidden' }`. When `disconnected`, shows a warning-styled banner ("Connection lost. Reconnecting..."). When `connected`, shows a brief success-styled confirmation. When `hidden`, renders nothing. Uses `role="status"` and `aria-live="polite"`. Ready for wiring into the thread detail page once Supabase Realtime channel status callbacks are exposed via the realtime utility.

## Offers

### Types (`src/features/messaging/types/offer.ts`)

| Type                 | Description                                                          |
| -------------------- | -------------------------------------------------------------------- |
| `Offer`              | Database Row type from `offers` table                                |
| `OfferInsert`        | Insert type — omits `id`, `created_at`, `updated_at`                 |
| `OfferStatus`        | `'pending' \| 'accepted' \| 'declined' \| 'countered' \| 'expired'`  |
| `OfferWithDetails`   | `Offer` joined with listing, buyer, and seller details               |
| `CreateOfferParams`  | `{ listingId, sellerId, amountCents }` — input for creating an offer |
| `CounterOfferParams` | `{ amountCents }` — input for countering an offer                    |

### The offer model

`buyer_id` / `seller_id` always name the listing's buyer and seller. `offered_by` names who made
the offer; it is **addressed to the other party** (`offerAddressee()` in `utils/offer-state.ts`).
A counter from the seller is therefore answered by the buyer, and vice versa (audit SB-B3 — counters
used to swap buyer and seller, and only the "seller" could answer, so every counter was a dead end).
One offer per thread is live: a partial unique index on `pending` rows, and a new offer from the
buyer continues their existing offer thread for that listing, expiring whatever was open.

`utils/offer-state.ts`: `offerAddressee`, `effectiveOfferStatus` (pending past expiry reads as
expired), `offerRoleFor(offer, userId)` → `respond | waiting | checkout | awaiting_payment | none`,
`pickLiveOffer(offers)`.

**Accepting leads to checkout.** Accept sets `expires_at` to now + 4 hours (the checkout window).
The buyer sees "Check Out at $X" on the bubble, which adds the listing to the cart and opens
`/checkout`; `checkout-deps.loadCandidates` reads the buyer's accepted, unexpired offer for each
listing and `buildCheckoutLine` prices one unit at the agreed amount (never above the asking
price), so the price is enforced on the server. The review step labels it "Your accepted offer".

### Server Services (`src/features/messaging/services/offers-server.ts`)

Reads as the member; writes with the service role after the checks below. Member-facing failures
throw `OfferError(message, status)`, which the routes return as `{ error }` with that status.

| Function                    | Description                                                                                                                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `createOfferServer`         | Listing active, not your own, 70% floor, **below the asking price** (SB-S5), no block; reuses the buyer's offer thread                                                                                       |
| `getOffersForThreadServer`  | Every offer in a thread the member can read, oldest first                                                                                                                                                    |
| `getOfferByIdServer`        | Enriched offer, or null if the member is neither buyer nor seller                                                                                                                                            |
| `acceptOfferServer`         | Addressee only, pending and in date; opens the 4-hour checkout window; system message                                                                                                                        |
| `declineOfferServer`        | Addressee only, pending and in date; system message                                                                                                                                                          |
| `counterOfferServer`        | Addressee only; marks the original `countered`, inserts the counter with `offered_by` = caller and `parent_offer_id`                                                                                         |
| `expirePendingOffersServer` | Cron: pending past 24h and unused accepted past their window → expired, with a thread line; a lapse on a sold or delisted listing uses `lapsedCheckoutOutcome` (the settled wording, no second notification) |

Every transition is conditional on the row still being `pending` and updates the offer bubble's
metadata snapshot too (`syncOfferMessage`). Notifications and emails for each step come from
`services/offer-notify-server.ts` (`notifyOfferEvent`).

### Client Services (`src/features/messaging/services/offers.ts`)

Thin `fetch` wrappers using `@/libs/fetch`.

| Function          | HTTP                            | Returns            |
| ----------------- | ------------------------------- | ------------------ |
| `getThreadOffers` | `GET /api/offers?threadId=`     | `Offer[]`          |
| `createOffer`     | `POST /api/offers`              | `Offer`            |
| `getOffer`        | `GET /api/offers/{id}`          | `OfferWithDetails` |
| `acceptOffer`     | `POST /api/offers/{id}/accept`  | `Offer`            |
| `declineOffer`    | `POST /api/offers/{id}/decline` | `Offer`            |
| `counterOffer`    | `POST /api/offers/{id}/counter` | `Offer`            |

### Offer Validation (`src/features/messaging/utils/offer-validation.ts`)

| Constant/Function                  | Value/Signature                                         | Description                                                                   |
| ---------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `OFFER_MIN_PERCENTAGE`             | `0.70`                                                  | Minimum 70% of listing price                                                  |
| `OFFER_EXPIRY_HOURS`               | `24`                                                    | Pending offers expire after 24 hours                                          |
| `OFFER_CHECKOUT_WINDOW_HOURS`      | `4`                                                     | Accepted offers expire after 4 hours                                          |
| `OFFER_DEFAULT_PREFILL_PERCENTAGE` | `0.80`                                                  | Default offer prefill at 80%                                                  |
| `validateOfferAmount`              | `(amountCents, listingPriceCents) => { valid, error? }` | 70% floor, and below the asking price (at or above it: "add it to your cart") |
| `calculateMaxOffer`                | `(listingPriceCents) => number`                         | One cent under the asking price                                               |
| `calculateMinOffer`                | `(listingPriceCents) => number`                         | Returns minimum acceptable cents                                              |
| `calculateDefaultOffer`            | `(listingPriceCents) => number`                         | Returns 80% prefill cents                                                     |
| `isOfferExpired`                   | `(expiresAt: string) => boolean`                        | Checks if offer has expired                                                   |

### Offer Lifecycle

```
pending ──→ accepted ──→ expired (4h checkout window)
   │
   ├──→ declined
   │
   ├──→ countered ──→ new pending offer from the other party (offered_by, parent_offer_id chain)
   │
   └──→ expired (24h)
```

## Blocks

Member blocking prevents a blocked member from sending messages or initiating threads with the blocker. The blocking action itself is triggered from messaging or profile UIs; the management view (list + unblock) lives in `src/features/blocks/`. See `src/features/blocks/AGENTS.md` for the full `member_blocks` schema, RLS policies, and enforcement points.

### Types (`src/features/messaging/types/block.ts`)

| Type                | Description                                      |
| ------------------- | ------------------------------------------------ |
| `MemberBlock`       | Database Row type from `member_blocks` table     |
| `MemberBlockInsert` | Insert type — `id` and `created_at` are optional |

### Server Services (`src/features/messaging/services/blocks-server.ts`)

Uses `@/libs/supabase/server` (cookie-based auth). Called by API route handlers only.

| Function              | Signature                                                 | Description                                                                                   |
| --------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `blockMemberServer`   | `(blockerId, blockedId) => Promise<MemberBlock>`          | Insert block row. Validates blocker != blocked. Throws `'Already blocked'` on 23505 duplicate |
| `unblockMemberServer` | `(blockerId, blockedId) => Promise<{ success: boolean }>` | Delete block row. Returns `{ success: false }` if not found                                   |

**Note:** For block checks (`isBlockedByServer`) and block list with member details (`getBlockedMembersServer`), use `src/features/blocks/services/block-server.ts` — the blocks feature is the canonical owner of enforcement and management queries.

### Client Services (`src/features/messaging/services/blocks.ts`)

Thin `fetch` wrappers using `@/libs/fetch`.

| Function        | HTTP                                   | Returns                |
| --------------- | -------------------------------------- | ---------------------- |
| `blockMember`   | `POST /api/members/block`              | `MemberBlock`          |
| `unblockMember` | `DELETE /api/members/block/{memberId}` | `{ success: boolean }` |

### API Routes

| Method | Route                            | Auth Required | Status Codes        | Description                                          |
| ------ | -------------------------------- | ------------- | ------------------- | ---------------------------------------------------- |
| POST   | `/api/members/block`             | Yes           | 201/400/401/409/500 | Block a member (400 on self-block, 409 on duplicate) |
| DELETE | `/api/members/block/[member_id]` | Yes           | 200/401/404/500     | Unblock a member (404 if not blocked)                |

## Utils

### notification-email.ts

**File:** `src/features/messaging/utils/notification-email.ts`

Two helper functions for email notifications in messaging and offer API routes:

| Function                | Signature                                                                      | Description                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `sendNotificationEmail` | `({ recipientId, subject, html, category? }) => Promise<void>`                 | Delegates to `sendMemberEmail` (notifications feature), gated by the member's email switch (`community_messages` by default). Never throws. |
| `getOfferEmailContext`  | `({ senderId, listingId, supabase }) => Promise<{ senderName, listingTitle }>` | Fetches sender name and listing title for offer email templates. Returns fallback values (`'A user'`, `'a listing'`) on any error.          |

**Usage in API routes:** Both functions are dynamically imported inside fire-and-forget `void (async () => { ... })()` blocks to avoid loading email modules on every request. Email dispatch never blocks the API response.

### image-moderation.ts

**File:** `src/features/messaging/utils/image-moderation.ts`

Moderation stub for image attachments. Exports `scanImage(buffer: Buffer): Promise<ImageScanResult>` where `ImageScanResult = { passed: boolean; reason?: string }`. Currently a pass-through stub that always returns `{ passed: true }`. Will be wired to the real image-scanner when #318 (platform-wide content moderation) lands.

### safety-filter.ts

**File:** `src/features/messaging/utils/safety-filter.ts`

Pure function that inspects outgoing message content before it is persisted. Processing order: **block → redact → nudge → pass**.

| Stage  | Trigger                                           | Action                                                                                                   |
| ------ | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Block  | Explicit/profane language patterns                | Returns `{ action: 'block' }` — message is rejected entirely                                             |
| Redact | PII patterns (phone, email, credit card via Luhn) | Returns `{ action: 'redact', filtered: '...' }` — PII replaced with `[removed]`                          |
| Nudge  | Off-platform dealing attempts, price negotiation  | Returns `{ action: 'nudge', nudgeType: '...' }` — message passes but triggers an in-thread nudge message |
| Pass   | No patterns matched                               | Returns `{ action: 'pass' }` — message is stored as-is                                                   |

Credit card detection uses Luhn validation to avoid false positives on numeric strings. Regex patterns are compiled at module level (not inside the function) for performance.

**Usage:**

```ts
import { filterMessage } from '@/features/messaging/utils/safety-filter';

const result = filterMessage(content);
if (result.action === 'block') {
  return new Response('Message blocked', { status: 422 });
}
```

## Public API

Consuming features import from the barrel export at `src/features/messaging/index.ts`:

```ts
import type {
  MessageThread,
  MessageThreadInsert,
  ThreadType,
  ThreadStatus,
  ThreadParticipant,
  ParticipantRole,
  ThreadWithParticipants,
  Message,
  MessageInsert,
  MessageType,
  MessageWithSender,
  Offer,
  OfferInsert,
  OfferStatus,
  OfferWithDetails,
  CreateOfferParams,
  CounterOfferParams,
  MemberBlock,
  MemberBlockInsert,
} from '@/features/messaging';

import {
  getThreads,
  getThread,
  createThread,
  getMessages,
  sendMessage,
  markThreadRead,
  archiveThread,
  getUnreadCount,
  createOffer,
  getOffer,
  acceptOffer,
  declineOffer,
  counterOffer,
  blockMember,
  unblockMember,
  useOffer,
  useCreateOffer,
  useOfferActions,
} from '@/features/messaging';
```

Server services (`messaging-server.ts`) are **not** exported from the barrel — they are server-only and imported directly by API route handlers only:

```ts
import {
  getThreadsServer,
  getThreadByIdServer,
  // ...
} from '@/features/messaging/services/messaging-server';
```

Components are imported directly from their component paths (not exported from the barrel):

```ts
import MessageButton from '@/features/messaging/components/message-button';
import MessageThread from '@/features/messaging/components/message-thread';
import OfferBubble from '@/features/messaging/components/offer-bubble';
import TypeBadge from '@/features/messaging/components/type-badge';
import ThreadList from '@/features/messaging/components/thread-list';
import CollapsibleHeader from '@/features/messaging/components/collapsible-header';
import ComposeBar from '@/features/messaging/components/compose-bar';
import MessageNode from '@/features/messaging/components/message-node';
import ListingNode from '@/features/messaging/components/message-node/listing-node';
```

## Directory Structure

```
src/features/messaging/
├── AGENTS.md
├── index.ts                                       # Barrel export (types + client services)
├── types/
│   ├── thread.ts                                  # MessageThread, ThreadType, ThreadStatus, ThreadParticipant, ParticipantRole, ThreadWithParticipants
│   ├── message.ts                                 # Message, MessageInsert, MessageType, MessageWithSender
│   ├── offer.ts                                   # Offer, OfferInsert, OfferStatus, OfferWithDetails, CreateOfferParams, CounterOfferParams
│   └── block.ts                                   # MemberBlock, MemberBlockInsert
├── services/
│   ├── messaging-server.ts                        # Server-side Supabase queries (cookie auth)
│   ├── messaging.ts                               # Client-side fetch wrappers
│   ├── offers-server.ts                           # Server-side offer operations (cookie auth + admin for cron)
│   ├── offers.ts                                  # Client-side offer fetch wrappers
│   ├── blocks-server.ts                           # Server-side block operations (cookie auth)
│   └── blocks.ts                                  # Client-side block fetch wrappers
├── hooks/
│   ├── use-threads.ts                             # Query: thread list — key: ['messages', 'threads', type ?? null, contextKey]
│   ├── use-thread.ts                              # Query: single thread — key: ['messages', 'threads', threadId]
│   ├── use-messages.ts                            # Infinite query: cursor-based — key: ['messages', 'threads', threadId, 'messages']
│   ├── use-send-message.ts                        # Mutation: optimistic prepend to messages cache
│   ├── use-create-thread.ts                       # Mutation: create thread, 409 = success
│   ├── use-mark-read.ts                           # Mutation: optimistic unread count reset
│   ├── use-unread-count.ts                        # Query: no polling — key: ['messages', 'unread-count']
│   ├── use-realtime-messages.ts                   # Realtime: subscribes to new messages, prepends to cache
│   ├── use-typing-indicator.ts                    # Realtime: broadcast + receive typing presence per thread
│   ├── use-online-status.ts                       # Realtime: broadcast + track member online presence
│   ├── use-realtime-unread-count.ts               # Realtime: invalidates unread-count key on participant changes
│   ├── use-offer.ts                               # Query: single offer — key: ['messages', 'offers', offerId]
│   ├── use-create-offer.ts                        # Mutation: create offer, invalidates offers + threads
│   └── use-offer-actions.ts                       # Mutation: accept/decline/counter with optimistic updates
├── components/
│   ├── message-button/                            # Reusable DM button for profile pages (auth gate + thread creation)
│   │   ├── index.tsx
│   │   └── message-button.module.scss
│   ├── type-badge/                                # Thread type pill (inquiry/offer/direct/custom_request)
│   │   └── index.tsx                              # Styling comes wholly from the shared Pill
│   ├── thread-list/                               # Inbox thread list + row components
│   │   ├── index.tsx                              # ThreadList container (ul/li wrapper)
│   │   ├── thread-row.tsx                         # Single thread row with avatar, badge, preview, timestamp
│   │   ├── thread-row.module.scss
│   │   └── thread-list.module.scss
│   ├── collapsible-header/                        # Thread context header (collapses on scroll)
│   │   ├── index.tsx
│   │   └── collapsible-header.module.scss
│   ├── compose-bar/                               # Message input with auto-expanding textarea
│   │   ├── index.tsx
│   │   └── compose-bar.module.scss
│   ├── message-node/                              # Non-bubble message types
│   │   ├── index.tsx                              # System + nudge messages
│   │   ├── listing-node.tsx                       # Inline listing card
│   │   └── message-node.module.scss
│   ├── message-thread/                            # Production chat thread UI
│   │   ├── index.tsx
│   │   └── message-thread.module.scss
│   ├── offer-bubble/                              # Inline offer display — all 5 offer statuses
│   │   ├── index.tsx
│   │   └── offer-bubble.module.scss
│   ├── typing-indicator/                          # Animated "is typing" indicator
│   │   ├── index.tsx
│   │   └── typing-indicator.module.scss
│   └── connection-status/                         # Realtime connection state banner (ready for wiring)
│       ├── index.tsx
│       └── connection-status.module.scss
└── utils/
    ├── safety-filter.ts                           # Content safety: block / redact PII / nudge / pass
    ├── offer-validation.ts                        # Offer amount validation, min/default calcs, expiry check
    └── notification-email.ts                      # Email notification helpers: pref check, send, offer context

src/app/api/messaging/
├── threads/
│   ├── route.ts                                   # GET (list with type filter), POST (create with 409 duplicate)
│   └── [thread_id]/
│       ├── route.ts                               # GET (single thread with participants)
│       ├── messages/
│       │   └── route.ts                           # GET (cursor-paginated), POST (send with safety filter + block check)
│       ├── read/
│       │   └── route.ts                           # PATCH (mark read, reset unread count)
│       └── archive/
│           └── route.ts                           # PATCH (archive thread)
└── unread-count/
    └── route.ts                                   # GET (total unread across active threads)

src/app/api/members/block/
├── route.ts                                       # POST (block a member)
└── [member_id]/
    └── route.ts                                   # DELETE (unblock a member)
```

## Key Patterns

- Thread participants are a separate join table (`message_thread_participants`) — RLS is enforced at the participant level, not on the thread itself
- `ThreadWithParticipants` carries a `my_unread_count` field computed at query time (not stored on the thread row) so callers don't need a second lookup
- Safety filter runs **before** persistence — if `action === 'redact'`, the API stores the filtered content in `content`, `is_filtered = true` and `metadata.redacted` (the kinds removed: `phone`, `email`, `address`, `card`). The sender's bubble shows `redactionNote()` — what was removed and that contact and payment stay on Nessi for buyer protection (audit SB-S13); the recipient sees only `[removed]`. The original goes to `moderation_flags` only: `original_content` is no longer written, because Realtime delivers whole rows to the recipient
- New-message notifications and emails go through `services/message-notify-server.ts` (`notifyNewMessage`): every other participant plus the staff of a shop participant, each person once, email only on the first unread message
- Inbox tabs come from `utils/inbox-tabs.ts`: All · Questions · Offers · People (+ Requests only when a custom request exists). Thread times use `utils/format-message-time.ts` ("9:05 AM")
- Paginated messages use a `cursor` (last message `id`) rather than offset pagination to avoid duplicate/skipped rows during real-time updates
- Off-platform nudges and price-negotiation nudges insert a `message_type = 'nudge'` system message into the thread rather than rejecting the original message — the user's message still sends, but they see in-thread guidance

## Related Features

- `src/features/listings/` — `listing_id` FK on threads; `listing_node` message type links to a listing card
- `src/features/email/` — Email templates for new message notifications and offer lifecycle events (`new-message.ts`, `offer-notification.ts`)
- `src/features/context/` — Context switching (member vs. shop identity) affects which participant role is assigned on thread creation
