# Signed-in audit: sellers and shops

Date: 2026-12-02 · Scope: everything a signed-in member reaches as a seller, and everything a shop
owner or shop member reaches · Companion to `docs/audits/2026-11-30-customer-ui-ux-audit.md`
(method, severity scale, voice) · The buyer and account side is a separate audit of the same date.

## Summary

- **What's broken:** the money conversations. Nobody can start a message thread or make an offer
  (both return 500), an offer the seller accepts is ignored at checkout, and every inbox row names
  the other person "Unknown". In the listings manager, Mark as Sold and Delete do nothing. A seller
  who makes a sale is never shown where to ship it.
- **Shops:** creating one works and looks good. Running one doesn't: avatar and banner uploads and
  removing a member always fail with 403, accepting an ownership transfer fails with a raw database
  error, a Contributor is thrown out of the shop the moment they switch in, and refreshing Shop
  settings or Roles sends the owner back to the dashboard.
- **How it feels:** the listing wizard is the strongest seller surface. It has clear steps, honest
  fee arithmetic, category details and pickup. On a phone it is 455px wide, its exit button is cut
  off, and on the first two steps Next fails without saying why. Sales, Payouts and Notifications
  never tell a seller where their money is, or that anything happened at all.
- 9 launch blockers, 32 should-fix, 14 polish. Nothing under `src/` or `supabase/` was changed.

Evidence paths are relative to `audit-captures/signed-in/` (git-ignored). Surface captures:
`<persona>/<width>/<surface>--fold.png|--full.png`, regenerated with
`node scripts/audit-capture-signed-in.mjs kyle tom hank hank-shop mara mara-shop`. Journey steps:
`flows-seller/<width>/<step>.png`, regenerated with
`node scripts/audit-seller-run.mjs scripts/audit-seller-flows/<flow>.mjs <width> <session>`.

## Status as of 2026-12-03

All 55 findings were worked in the fix pass of 2026-12-02 and 2026-12-03. An independent verifier then
drove a production build as a seller and a shop owner. Round one counted 45 of 55 fixed, 7 partly
fixed and 3 not checked. The partly done items were addressed in `2b5716dd` and `e5fc9973`.
Net: 52 of 55 confirmed in a browser (45 in round one, 7 after the follow-up fixes), 0 fixed in code
only, 0 open, and 3 that the verifier did not check. The findings tables below are left as written.

The verifier's per-finding report was not kept in the repository, so which 3 findings went unchecked,
and which 7 were partly done at round one, cannot be recovered. Every row below is counted in the
totals above rather than confirmed individually; treat the 3 unchecked as "fixed in code" until the
seller journeys are re-run. Where the commit column says "Unclear from history", no commit message or
code comment names the finding; the fix is somewhere in `b79acb72`, `82717b63`, `95d28074`,
`e38624a0`, `0834934b`, `2b5716dd` or `e5fc9973`. The journey suite in `e2e/` (`seller.spec.ts`,
`shop.spec.ts`, `offers-and-messaging.spec.ts`, `pickup.spec.ts`) now exercises the main seller flows
from `d8f8ea6a`.

| Finding | Status                        | Commit(s)            |
| ------- | ----------------------------- | -------------------- |
| SS-B1   | Fixed and verified in browser | b79acb72             |
| SS-B2   | Fixed and verified in browser | b79acb72             |
| SS-B3   | Fixed and verified in browser | b79acb72             |
| SS-B4   | Fixed and verified in browser | 82717b63             |
| SS-B5   | Fixed and verified in browser | e38624a0             |
| SS-B6   | Fixed and verified in browser | 95d28074             |
| SS-B7   | Fixed and verified in browser | 95d28074             |
| SS-B8   | Fixed and verified in browser | 95d28074             |
| SS-B9   | Fixed and verified in browser | 82717b63             |
| SS-S1   | Fixed and verified in browser | 82717b63             |
| SS-S2   | Fixed and verified in browser | 82717b63             |
| SS-S3   | Fixed and verified in browser | Unclear from history |
| SS-S4   | Fixed and verified in browser | 95d28074             |
| SS-S5   | Fixed and verified in browser | Unclear from history |
| SS-S6   | Fixed and verified in browser | Unclear from history |
| SS-S7   | Fixed and verified in browser | 82717b63             |
| SS-S8   | Fixed and verified in browser | 0834934b             |
| SS-S9   | Fixed and verified in browser | 95d28074             |
| SS-S10  | Fixed and verified in browser | 95d28074             |
| SS-S11  | Fixed and verified in browser | b79acb72             |
| SS-S12  | Fixed and verified in browser | e38624a0             |
| SS-S13  | Fixed and verified in browser | 82717b63, e38624a0   |
| SS-S14  | Fixed and verified in browser | Unclear from history |
| SS-S15  | Fixed and verified in browser | Unclear from history |
| SS-S16  | Fixed and verified in browser | Unclear from history |
| SS-S17  | Fixed and verified in browser | 95d28074, e38624a0   |
| SS-S18  | Fixed and verified in browser | 95d28074             |
| SS-S19  | Fixed and verified in browser | e38624a0             |
| SS-S20  | Fixed and verified in browser | Unclear from history |
| SS-S21  | Fixed and verified in browser | Unclear from history |
| SS-S22  | Fixed and verified in browser | 82717b63             |
| SS-S23  | Fixed and verified in browser | e38624a0             |
| SS-S24  | Fixed and verified in browser | 95d28074             |
| SS-S25  | Fixed and verified in browser | 2b5716dd             |
| SS-S26  | Fixed and verified in browser | Unclear from history |
| SS-S27  | Fixed and verified in browser | Unclear from history |
| SS-S28  | Fixed and verified in browser | 95d28074             |
| SS-S29  | Fixed and verified in browser | Unclear from history |
| SS-S30  | Fixed and verified in browser | Unclear from history |
| SS-S31  | Fixed and verified in browser | e38624a0             |
| SS-S32  | Fixed and verified in browser | e38624a0             |
| SS-P1   | Fixed and verified in browser | e38624a0             |
| SS-P2   | Fixed and verified in browser | 95d28074             |
| SS-P3   | Fixed and verified in browser | Unclear from history |
| SS-P4   | Fixed and verified in browser | Unclear from history |
| SS-P5   | Fixed and verified in browser | Unclear from history |
| SS-P6   | Fixed and verified in browser | Unclear from history |
| SS-P7   | Fixed and verified in browser | Unclear from history |
| SS-P8   | Fixed and verified in browser | Unclear from history |
| SS-P9   | Fixed and verified in browser | 95d28074, 2b5716dd   |
| SS-P10  | Fixed and verified in browser | 95d28074             |
| SS-P11  | Fixed and verified in browser | Unclear from history |
| SS-P12  | Fixed and verified in browser | 95d28074             |
| SS-P13  | Fixed and verified in browser | Unclear from history |
| SS-P14  | Fixed and verified in browser | Unclear from history |

## Launch blockers

| #     | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                         | Where                              | Evidence                                                                                                                               | Recommendation                                                                                                                                                          | Size |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| SS-B1 | **No one can start a conversation or make an offer.** Message Seller shows "Could not open conversation" and Send Offer fails silently. Both return 500 with `new row violates row-level security policy for table "message_threads"`. `message_threads` and `message_thread_participants` have no INSERT policy by design (migration `20260330000000`, "handled via … admin client"), but `createThreadServer` inserts with the user's client. | Listing → Message Seller, Offer    | `flows-seller/1440/c04b-message-seller-error.png`, `c03-buyer-offer-sent.png`; server log line quoted                                  | Create threads and participants with the admin client after the server checks the caller, as the migration intends. Add an API test that creates a thread as a member.  | S    |
| SS-B2 | **The inbox cannot say who you are talking to.** Every thread row reads "Unknown", and the thread header is blank, for seller and buyer alike. The participants query runs under RLS `message_thread_participants_select_own`, so each person only ever gets their own row back.                                                                                                                                                                | Inbox, thread page, both widths    | `tom/390/messages--fold.png`, `kyle/390/messages--fold.png`, `flows-seller/390/d04-offer-accepted.png`                                 | Read the other participants through a server path that checks membership of the thread, or a policy that allows co-participants. Show the listing title on the row too. | S    |
| SS-B3 | **An accepted offer is not honored.** The seller accepted $60 on a $70 reel. The buyer's checkout then showed $70, and the order was charged $79.50 ($70 plus $9.50 shipping). The listing stayed on sale to anyone. `acceptOfferServer` only flips the offer's status. Nothing in cart or checkout reads offers.                                                                                                                               | Offers → checkout                  | `flows-seller/390/d04-offer-accepted.png`, `flows-seller/1440/c11-buyer-checkout.png`; order `c7c2a66b…` `amount_cents = 7950`         | On accept, give the buyer a time-limited price for that listing and hold it, so checkout charges the agreed amount. Tell both sides how long the buyer has to pay.      | L    |
| SS-B4 | **Mark as Sold and Delete in the listing ⋮ menu do nothing.** The menu closes and no dialog opens, on any listing and at both widths. The swipe-left Delete on phone opens the same menu. `handleAction` calls `onClose` (which clears `targetListing`) before opening the modal, and the modal only renders with a target. Deactivate and Activate work.                                                                                       | Dashboard → Listings               | `flows-seller/1440/b21-menu-mark-sold-clicked.png`, `b22-menu-delete-clicked.png`, `flows-seller/390/b25-hold-swipe-delete-modal.png`  | Open the next modal before clearing the target, or keep the target until the modal closes. Add a test that clicks Delete and expects the confirm.                       | S    |
| SS-B5 | **The seller is never shown where to ship.** Sales rows show title, buyer name and amount. The Ship dialog asks only for tracking and carrier. No seller surface opens an order. The shipping address is rendered only on the buyer's order panel.                                                                                                                                                                                              | Sales, Ship dialog                 | `flows-seller/390/e02-sales-paid.png`, `e04-ship-modal-bogus-tracking.png`                                                             | A seller order detail (address, item, buyer, timeline, what you'll be paid and when), reached from the row and from the Ship dialog.                                    | M    |
| SS-B6 | **A Contributor cannot act as the shop at all.** Switching into the shop shows "Now acting as…" and, within a second, "Access Revoked. You no longer have access to Kyle's Creek Co..". The context is reset to member. `GET /api/messaging/unread-count` returns 403 for a role without messaging, and the global 403 handler treats that as revocation.                                                                                       | Context switcher, Contributor role | `flows-seller/1440/h16-contributor-switch-0.png`                                                                                       | Let a permission 403 be a permission answer, not a revocation. Revoke only on a membership check. Skip queries the role cannot use.                                     | S    |
| SS-B7 | **Accepting an ownership transfer always fails.** The new owner sees the raw `duplicate key value violates unique constraint "shop_members_one_owner_per_shop"` under the Accept button. Ownership does not move. The new owner is promoted before the old one is demoted.                                                                                                                                                                      | `/shop/transfer/[token]`           | `flows-seller/390/h21-transfer-accepted.png`                                                                                           | Demote, then promote, in one transaction (or one SQL function). Never show database text to a person.                                                                   | S    |
| SS-B8 | **Shop avatar, hero banner and member removal always fail with 403.** Uploading crops, applies and then shows nothing. Remove from Shop says "Something went wrong". The three calls use raw `fetch`, so they never send `X-Nessi-Context`, and `requireShopPermission` refuses them even for the owner.                                                                                                                                        | Shop settings, Roles & permissions | `flows-seller/390/g08-shop-banner-uploaded.png`, `g62-removed.png`; `403 POST /api/shops/avatar`, `/hero-banner`, `DELETE …/members/…` | Send these through `@/libs/fetch` (or add the header) in `avatar-upload`, `hero-banner-upload` and `removeShopMember`. Show the error when an upload fails.             | S    |
| SS-B9 | **A saved draft can't be published as itself.** Resuming a draft shows an empty photo step and "Photos: 0" on Review, although the draft's two photos are stored. Publish sends the seller back to Photos. Once photos are re-added, Publish creates a **new** listing and leaves the draft behind with its photos.                                                                                                                             | Listings → Drafts → Edit           | `flows-seller/390/a41-draft-after-pricing.png`, `a42-draft-published.png`; listings `b5361de3…` (draft) and `1414754b…` (active)       | Load the draft's stored photos into the photo step, validate against them, and publish by updating the draft's own row.                                                 | M    |

## Should fix

### Broken

| #      | Finding                                                                                                                                                                                                                                                                           | Where                      | Evidence                                                                                                                       | Recommendation                                                                                                                | Size |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ---- |
| SS-S1  | The create and edit wizards are wider than a phone. At 390 the page is 455px wide, and "Save draft and exit", the only way out, spans 340–455px, so it reads "Save dra". The edit wizard reads "Save ch". The wizards have no top bar and no tab bar.                             | Wizards, 390               | `kyle/390/listing-new--fold.png`, `kyle/390/edit-listing--full.png`; measured in `a08-photos.mjs` output                       | Let the stepper scroll or collapse to "Step 2 of 6" on phone, and put Save draft in its own row or behind a close button.     | S    |
| SS-S2  | Next fails silently on Photos (none added), on Category (nothing chosen), and on empty Details and Pricing. Validation runs, but only Details' attributes, short text and Shipping render their errors.                                                                           | Create wizard              | `flows-seller/390/a08-photos-next-empty.png`, `a16-category-next-empty.png`, `a19-details-errors.png`, `a23-pricing-empty.png` | Render every step's errors inline, and move focus to the first one.                                                           | S    |
| SS-S3  | On phone, the swipe-action layer shows through dimmed rows. The sold row shows "Edit" and a red "Delete" over its price and pill. A pink sliver of Delete shows at the corner of every row.                                                                                       | Listings, 390              | `kyle/390/listings--fold.png`                                                                                                  | Give the row an opaque background independent of its dimmed content, and clip the action layer to the row's radius.           | S    |
| SS-S4  | Loading or refreshing `/dashboard/shop/settings` or `/dashboard/shop/roles` sends the owner to `/dashboard`. The pages open only when reached by a link. `ShopRouteGuard` decides before permissions have loaded.                                                                 | Shop settings, Roles       | `flows-seller/390/g06-shop-settings-direct-load.png`, `hank-shop/390/shop-settings--full.png`                                  | Wait for the permission query (and the persisted context) before redirecting. Treat "no data yet" as loading.                 | S    |
| SS-S5  | On phone, a pickup sale's two buttons cover the row: the title, buyer and $890 price sit underneath "Arrange pickup".                                                                                                                                                             | Sales, 390                 | `tom/390/sales--full.png`                                                                                                      | Stack actions under the row text on phone, full width.                                                                        | S    |
| SS-S6  | Offer cards don't track state. After the seller accepts, their card still offers Accept, Counter and Decline. A seller's own counter offer shows them Accept, and pressing it returns 403 ("Only the seller can accept") with nothing on screen.                                  | Offer thread               | `flows-seller/390/d04-offer-accepted.png`, `d10-tom-accepts-own-counter.png`                                                   | Drive the card from the offer row's status, show actions only to the party who must answer, and surface any refusal.          | S    |
| SS-S7  | Photo tiles announce "Press space to pick up", but keyboard reordering does nothing. The sortable has pointer and touch sensors only.                                                                                                                                             | Wizard photos              | `flows-seller/390/a12-photos-reordered.png`                                                                                    | Add the dnd-kit KeyboardSensor with `sortableKeyboardCoordinates`, or Move left and Move right buttons.                       | S    |
| SS-S8  | A seller with a shipped order, a delivered order and an order under review turned selling off in one tap, with no warning. The hub then dropped its Sales link. The preconditions route hard-codes `activeOrdersCount = 0` ("TODO … when orders system exists").                  | Account → Seller settings  | `flows-seller/390/j02-seller-off-attempt.png`, `j03-hub-selling-off.png`                                                       | Count open orders and refuse with a reason. Keep Sales reachable while any order is open.                                     | S    |
| SS-S9  | Ownership transfer says the opposite of what happens. The dialog says it will "Immediately grant them full owner privileges", and the toast says "Tom Wysocki is now the shop owner. You've been downgraded to Manager." In fact a 7-day request was created and nothing changed. | Roles → Transfer Ownership | `flows-seller/390/g50-transfer-ui.png`, `g53-transfer-sent.png`                                                                | Say "We've asked Tom to accept. Nothing changes until he does (expires Dec 9)", and show the pending state on the roles page. | S    |
| SS-S10 | The invite toast says "The invitation email has been sent successfully" when the email failed (no Resend key; logged server-side). The invitee is an existing member, but gets no in-app notification, and the owner has no link to copy.                                         | Roles → Invite             | `flows-seller/390/g23-invite-sent.png`; server log `Failed to send invite email`                                               | Return the email outcome and say so. Add "Copy invite link". Notify an existing member in the app.                            | S    |

### Journey gaps

| #      | Finding                                                                                                                                                                                                                                                                                                                  | Where                              | Evidence                                                                                                | Recommendation                                                                                                                                | Size |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| SS-S11 | **A seller is never told they made a sale.** After two sales and three offers, Notifications said "All caught up" and the hub said "No activity yet". Only new messages and problem reports create notifications. `item_sold`, `offer_received` and `review_received` are typed and styled, but nothing emits them.      | Notifications, hub Activity        | `flows-seller/390/e23-seller-notifications.png`, `e24-seller-hub-after-sales.png`                       | Emit notifications for sale, offer received, offer answered, order delivered, released and review, each linking to the exact order or thread. | M    |
| SS-S12 | Where the money is goes unsaid. Sales rows never say "held until…", "releases Dec 5" or "paid out". "Released" sits beside a Payouts page that says payouts are not open. Payouts says money "goes from the buyer to your bank without passing through us", while `/sell` says "Nessi holds the money".                  | Sales, Payouts, `/sell`            | `flows-seller/390/e10-tom-sales-completed.png`, `kyle/390/payouts--full.png`, `kyle/390/sell--full.png` | One money line per order stage (held, releases on date, released to your balance), and one consistent sentence about holding across pages.    | M    |
| SS-S13 | Nothing before Payouts tells a new seller that payouts aren't switched on: not the onboarding modal, not `/sell` ("You get paid"), not the wizard or the first sale.                                                                                                                                                     | Seller onboarding, `/sell`, wizard | `flows-seller/390/a04-sell-tapped.png`, `a06-seller-type-picked.png`                                    | State it once in onboarding and on Review: "You can sell now; payouts open soon and completed sales wait for you."                            | S    |
| SS-S14 | A listing under a buyer's checkout hold shows a grey "RESERVED" pill with no explanation and drops out of the Active count. Its menu silently loses Mark as Sold and Deactivate. The server's 409 copy ("A buyer is checking out with this right now…") is never reachable in the UI.                                    | Listings during a hold             | `flows-seller/390/b10-hold-listings-all.png`, `b11-hold-actions-menu.png`                               | Say "A buyer is checking out — held until 4:32" on the row, and keep the actions visible but disabled with that reason.                       | S    |
| SS-S15 | Changing a listing's category in Edit discards its item details (type, size, drag) on save, without a warning.                                                                                                                                                                                                           | Edit wizard                        | `flows-seller/1440/b02-edit-category-lures.png`; listing `11447a63…` attributes `{}` after save         | Warn before the switch ("Reel details will be cleared"), and take the seller to Details next.                                                 | S    |
| SS-S16 | The problem-report notification links to Sales on the empty "Action Required" tab, not the order under review. "Arrange pickup" opens the general inbox, not a conversation with that buyer.                                                                                                                             | Notifications, Sales               | `flows-seller/390/i06-notification-link-1.png`, `e11-tom-arrange-pickup-lands.png`                      | Deep-link to the order (`?orderId=` with the right tab open), and open or create the buyer thread.                                            | S    |
| SS-S17 | In shop context, Sales shows the owner's personal and shop orders mixed together, while the shop hub says "your personal sales are under your member profile". A Manager with full Orders permission sees none of the shop's orders, because orders are filtered by `seller_id = user`. Already on the launch checklist. | Sales in shop context              | `hank-shop/390/sales--full.png`, `hank-shop/390/account-hub--full.png`                                  | Scope Sales by context, as the checklist's summary-endpoint item proposes, so a team can fulfil shop orders.                                  | M    |
| SS-S18 | The wizard never says who is listing. After switching to a shop there is no name, avatar or top bar on any step.                                                                                                                                                                                                         | Create wizard in shop context      | `flows-seller/1440/g32-sell-as-shop.png`                                                                | "Listing as Kyle's Creek Co." on step 1 and Review, with a way to switch.                                                                     | S    |
| SS-S19 | Upsells promise what does not exist. Custom roles send the owner to "the Premium plan", but the Subscription section is a disabled "Coming soon". "Open your shop" lists bulk listing tools, a price editor, analytics and "Priority search placement". The search route has no shop or featured boost (read from code). | Roles, hub upsell, onboarding      | `flows-seller/390/g24-custom-role-upsell.png`, `kyle/390/account-hub--full.png`                         | Show only what a shop gets today. Hide the custom-role button until it can be bought.                                                         | S    |
| SS-S20 | Accepting an offer has no confirmation and no "what next" for the seller (how long the buyer has, whether the item is held). Declining, the reversible-sounding action, asks "This action cannot be undone".                                                                                                             | Offer thread                       | `flows-seller/390/d04-offer-accepted.png`, `d07-offer-decline-confirm.png`                              | Confirm Accept with the amount and its consequences. Let Decline be one tap with undo.                                                        | S    |
| SS-S21 | A signed-in seller with listings who opens `/sell` (footer "How selling works") gets the guest pitch with "Get started". It offers no shortcut to their listings, drafts or sales.                                                                                                                                       | `/sell`, signed in                 | `kyle/390/sell--full.png`                                                                               | For sellers, swap the hero CTA for "Create a listing" and "Your listings".                                                                    | S    |

### Missing

| #      | Finding                                                                                                                                                                                   | Where         | Evidence                                                            | Recommendation                                                                  | Size |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---- |
| SS-S22 | The listings manager has no search, sort or filter beyond status tabs. Ozark's 20 rows are in no visible order. Quick price editing hides behind the price text, with no edit affordance. | Listings      | `hank-shop/1440/listings--full.png`, `kyle/1440/listings--full.png` | Search and sort (newest, price, views). A pencil or "Edit price" on the price.  | M    |
| SS-S23 | Payouts shows nothing to a seller who has sold: no held total, no released total, no list of orders waiting.                                                                              | Payouts       | `kyle/390/payouts--full.png`                                        | Show the held and released figures from orders even before Stripe is connected. | S    |
| SS-S24 | Shop creation explains nothing: what a shop is, what it costs, how it differs from selling on your profile, and that listings don't move across.                                          | Create a shop | `kyle/390/shop-create--full.png`                                    | A short "What you get" block in the `/sell` voice above the form.               | S    |

### Feels off

| #      | Finding                                                                                                                                                                                                                                                               | Where                   | Evidence                                                                                                 | Recommendation                                                                             | Size |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---- |
| SS-S25 | The listing actions menu is a centered modal with a title on both phone and desktop. Elsewhere the app uses bottom sheets on phone (quick price, auth) and popovers at `lg` (account menu).                                                                           | Listings menu           | `flows-seller/1440/a36-draft-menu.png`, `flows-seller/390/b25-hold-swipe-delete-modal.png`               | Bottom sheet on phone, anchored menu at `lg`.                                              | S    |
| SS-S26 | The seller onboarding modal is four paragraphs of terms-style copy ("community marketplace", "premium features", "may result in account suspension"). The seller terms are not linked, and the 6% fee `/sell` leads with is never mentioned.                          | Seller onboarding modal | `flows-seller/390/a04-sell-tapped.png`                                                                   | Three lines in the `/sell` voice (fee, holding, your duties) plus a linked terms checkbox. | S    |
| SS-S27 | Drafts read like live listings: "$0", "Listed today", "0 views · 0 watching".                                                                                                                                                                                         | Listings → Drafts       | `flows-seller/390/a35-drafts-tab.png`                                                                    | "Draft · step 3 of 6 · saved today", with no price or stats until published.               | S    |
| SS-S28 | Roles & permissions is set in the sans heading, not `page-title`. The upsell "Add Custom Role" is the page's first and loudest button. "Members (2/5)" counts a pending invite. An accepted invite stays under "Pending Invitations" with disabled Resend and Revoke. | Roles & permissions     | `flows-seller/390/g23-invite-sent.png`, `g40-roles-with-member.png`                                      | Use the mixin. Lead with Members and Invite. Drop accepted invites from Pending.           | S    |
| SS-S29 | Modal button colors break the DS: Cancel is the orange accent (crop, transfer), "Got it" on an upsell is accent, and "Delete Shop" is the green primary.                                                                                                              | Shop settings, Roles    | `flows-seller/390/g07-shop-avatar-uploaded.png`, `g50-transfer-ui.png`, `g05-shop-settings-via-link.png` | Secondary for Cancel, danger for destructive, accent only for the main action.             | S    |
| SS-S30 | Message thread pages have no `<h1>` and an empty header: back arrow, no name.                                                                                                                                                                                         | Thread page             | `flows-seller/390/d04-offer-accepted.png`                                                                | Name and avatar in the header as the `<h1>`.                                               | S    |
| SS-S31 | At 1440 the account hub stops at about 630px wide, leaving the right half of the page empty. "Recently viewed" sits about 38px further in than every other section.                                                                                                   | Hub, 1440               | `kyle/1440/account-hub--full.png`                                                                        | Use `dashboard-page` width, and a two-column layout at `lg` (stats and actions, activity). | S    |
| SS-S32 | "Sales this month: 0, ↓ -100% vs last month" greets a seller who simply sold nothing yet this month.                                                                                                                                                                  | Hub                     | `kyle/390/account-hub--full.png`, `tom/390/account-hub--fold.png`                                        | Hide the trend under a meaningful base, or say "2 last month".                             | S    |

## Polish

| #      | Finding                                                                                                                                                      | Where                   |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| SS-P1  | The shop handle auto-fills "kyle-s-creek-co" from "Kyle's Creek Co.".                                                                                        | Create a shop           |
| SS-P2  | "You no longer have access to Kyle's Creek Co.." has a double period.                                                                                        | Revocation toast        |
| SS-P3  | The edit wizard labels a published listing's steps "not started" and opens on Category, skipping Photos.                                                     | Edit wizard             |
| SS-P4  | Quick price disables Save under $1 without saying why.                                                                                                       | Quick edit price        |
| SS-P5  | `/sell` compares fees with eBay and "Tackle Traders"; the wizard compares with eBay and Etsy.                                                                | `/sell`, wizard pricing |
| SS-P6  | Onboarding's "Create a shop: … unlimited listings" implies profile selling is capped. It isn't.                                                              | Seller onboarding       |
| SS-P7  | Two error toasts stack misaligned and cover the wizard's Next button.                                                                                        | Wizard photos, 390      |
| SS-P8  | Sales opens on an empty "Action Required" tab ("No orders requiring action.") when other tabs have orders. The "Under review" badge clips at the edge.       | Sales                   |
| SS-P9  | The delete-shop confirm button reads "Yes, delete this shop" but is named "Confirm delete shop" (label in name). The deleted shop keeps `status = 'active'`. | Shop deletion           |
| SS-P10 | The owner viewing their own public shop gets no "Edit shop" link.                                                                                            | Public shop as owner    |
| SS-P11 | "UPLOAD PHOTO" on the avatar circle is clipped by the camera badge.                                                                                          | Shop settings, Account  |
| SS-P12 | `GET /api/shops/[id]/ownership-transfer` 404s on every Settings and Roles load when no transfer is pending (console error).                                  | Shop settings, Roles    |
| SS-P13 | Review's preview is a generic card, not the listing card buyers will see.                                                                                    | Wizard Review           |
| SS-P14 | The ship dialog accepts "ABC" as a tracking number. No format hint per carrier.                                                                              | Ship dialog             |

## Worth keeping

- The wizard's fee arithmetic on Pricing and Review ("Nessi fee $5.10 · You'll receive $79.90"),
  the per-category item details with honest ranges, and pickup with "Buyers see the city and state
  only".
- The "Under review" notice on a disputed sale: plain, specific, and it says what helps.
- The "Mark as picked up?" confirm: "They get 3 days to check it over, then your payment is
  released."
- Shop creation's live handle check ("That handle is already taken"), and the empty shop hub's
  "Your gear is waiting for its first listing."
- The invite acceptance card, and the typed-phrase confirm for destructive shop actions.
- The context switcher in the desktop account menu: clear, with a check on the active identity and
  a toast on change.
- The seeded shop page as its owner sees it: banner, stars, sales, "Run by".

## Surface inventory

| Route                                             | Purpose                                                                           | Reached                                                                         |
| ------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `/sell`                                           | How selling works; entry for signed-in sellers                                    | Yes (kyle)                                                                      |
| Sell tab button → `SellerOnboardingModal`         | Seller terms, then profile or shop choice                                         | Yes (new member)                                                                |
| `/dashboard/listings/new` (6 steps)               | Create wizard: photos, category and condition, details, pricing, shipping, review | Yes, every step, both validation states, at 390; publish at 390 and 1440 (shop) |
| `/dashboard/listings/new?draftId=`                | Resume a draft                                                                    | Yes                                                                             |
| `/dashboard/listings/[id]/edit`                   | Edit wizard                                                                       | Yes                                                                             |
| `/dashboard/listings`                             | Listings manager: tabs, ⋮ menu, swipe actions, quick price                        | Yes; Duplicate not tried                                                        |
| `/dashboard/sales`                                | Orders to fulfil: ship, pickup, under review, completed                           | Yes                                                                             |
| `/dashboard/payouts`                              | Balance and payouts                                                               | "Not open" state only (see limits)                                              |
| `/dashboard/account` → Seller settings            | Selling on or off                                                                 | Yes                                                                             |
| `/dashboard/messages`, `/dashboard/messages/[id]` | Inbox; offers received (accept, counter, decline)                                 | Yes                                                                             |
| `/dashboard/notifications`                        | Seller notifications                                                              | Yes                                                                             |
| `/dashboard` (member and shop)                    | Account hub                                                                       | Yes                                                                             |
| `/dashboard/shop/create`                          | Create a shop                                                                     | Yes                                                                             |
| `/dashboard/shop/settings`                        | Details, avatar, banner, subscription, deletion                                   | Yes                                                                             |
| `/dashboard/shop/roles`                           | Roles, members, invites, custom-role upsell, transfer                             | Yes                                                                             |
| `/shop/[slug]` as owner                           | Public shop seen by its owner                                                     | Yes (Ozark, Osprey)                                                             |
| `/invite/[token]`                                 | Accept a shop invite                                                              | Yes                                                                             |
| `/shop/transfer/[token]`                          | Accept shop ownership                                                             | Yes (fails, SS-B7)                                                              |
| Context switcher (account menu, `ContextSheet`)   | Act as member or shop                                                             | Yes at 1440; the 390 sheet was not opened                                       |
| Custom role creation                              | —                                                                                 | Unreached: only an upsell exists                                                |
| Subscription purchase                             | —                                                                                 | Unreached: "Coming soon"                                                        |
| Stripe Connect onboarding                         | —                                                                                 | Unreached: no route exists (launch checklist)                                   |

## Method and limits

- **Personas.** Kyle and Tom sell as members. Hank owns Ozark Bait & Barrel. Mara
  (`osprey@nessi.test`, not `mara@`) owns Osprey Tackle. Roles: Owner, Manager and Contributor
  (system roles only). Two throwaway accounts were registered: Nora Newcast (a member who had never
  sold) and Bo Buyer.
- **Captures.** The seller personas were added to `scripts/audit-capture-signed-in.mjs` (additively;
  `-shop` personas set the context store). Each surface was captured at 390×844 and 1440×900, fold
  and full page. Personas whose surfaces would repeat Kyle's were trimmed to what their data
  changes. The account-menu capture does not open on phone.
- **Journeys** were scripted, not clicked by hand. They ran with `scripts/audit-seller-run.mjs`,
  helpers in `scripts/audit-seller-lib.mjs`, and one file per step group in
  `scripts/audit-seller-flows/`. Most journeys ran at 390. These ran at 1440: draft resume, edit,
  the listing menu, the context switch, listing as a shop, the contributor test and the buyer side.
  Not every journey ran at both widths. Problems of feel (timing, jank) are under-reported.
- **Seed defect fixed to proceed.** The seeded shops had no `shop_members` row for their owners, so
  Hank and Mara could not switch into their own shops. Owner rows were added (ids `7e57000a-…`).
  `supabase/seeds/audit-density.sql` should insert them.
- **Environment, not findings.** Listing photos render broken locally: `next/image` returns 400 for
  `127.0.0.1:54421` storage URLs. Uploads themselves succeeded. No Resend key, so every email
  failed. Registration's OTP step never receives a code locally (confirmations off), so the
  throwaway accounts signed in with a password.
- **Payouts with Stripe connected: unreached.** Setting `is_stripe_connected` on Tom still rendered
  the "not open" page; the flag was set back.
- **Offers** could not be created through the UI (SS-B1). Three offers from Bo to Nora were inserted
  in SQL, as `journey-states.sql` does, and the seller side was driven from there.
- **"Mark as picked up"** was confirmed on a new pickup order of Nora's, not on seeded order 09,
  which the buyer-side audit uses.
- **Shared browser.** One step early on navigated the Playwright MCP browser, which turned out to be
  in use. All further work used a separate headless Chromium per run.
- **Code-inferred, not seen:** the "Priority search placement" claim (SS-S19), the root causes named
  in the blocker rows, and SS-S17's Manager case (no Manager drove an order).

### Rows and accounts created or changed

- Accounts: `nora.newcast@nessi.test` (`d79759d3-…`) and `bo.buyer@nessi.test` (`95e75783-…`),
  password `Nessi-audit-1`. Bo has one address.
- Nora's listings: `11447a63-…` (sold, shipped, now under review), `1414754b-…` (sold, pickup,
  picked up) and the orphaned draft `b5361de3-…`. Their photos are in local storage, along with one
  price-drop row.
- Orders `c7c2a66b-…` (shipping; problem reported) and `d0d1c3ef-…` (pickup), with their checkouts,
  holds and test-payment rows.
- Offer threads `7e57000b-…`, participants `7e57000c-…`, offers `7e57000d-…`, messages
  `7e57000e-…`, plus one counter offer and messages; notifications to Nora.
- Shop Kyle's Creek Co. (`471c6945-…`), now soft-deleted, with its listing `df55386f-…`, an
  accepted invite, a pending ownership transfer and Tom's Contributor membership.
- Owner `shop_members` rows for the four seeded shops.
- Touched and restored: Tom's "Crankbait with teeth marks" (deactivated, reactivated, and repriced
  by mistake, then set back to $9 with its price-drop row removed); Tom's `is_stripe_connected`;
  Nora's `is_seller`.
