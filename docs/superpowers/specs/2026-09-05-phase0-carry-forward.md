# Phase 0 carry-forward — the backlog that was invisible

**Opened:** 2026-09-05 · **Source:** the Phase 0 agent hand-off files under `.superpowers/sdd/`, which is
gitignored (`.gitignore:36`) · **Status:** live backlog, owned by the phase named against each item.

## Why this file exists

Phase 0 rebuilt the shared component layer with many parallel agents. Each one recorded what it could
not fix itself, because the file belonged to another agent. Those records went into JSON inside a
gitignored directory, so **the backlog was never published and nobody worked from it**.

That this was a real cost is not a hypothesis. One `blocked` entry recorded that changing the shared
`formatPrice` default silently switched every call site to whole dollars, and that the money-critical
ones still needed migrating to `formatPriceExact`. Nobody saw it. Weeks later a code review
rediscovered the same thing as a live defect: two transactional emails now read "Funds of $140", and
the payout ledger renders a right-aligned currency column as `$140` / `$8.40` / `$131.60`. It is item
**CF-1** below, and it is still open.

## How this list was built

All 121 recorded items were re-checked against the working tree on 2026-09-05, not copied forward.
**40 were already done or had become moot and are not listed here.** 81 are still live:
2 blocking, 25 warning, 54 info.
Counts stated in the original entries were re-derived; where the old number was wrong the real one is used.

## Fixed on 2026-09-05, after this list was written

Four blocking defects were cleared before the Phase 0 work was committed. They are struck from the
counts above; the rest of the list stands.

| Was                                                                                                                             | Now                                                                                                                                                                                                                                                                                                                                                                                                      | Proof                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **CF-1** — 38 money-critical `formatPrice` call sites unmigrated                                                                | **Fixed.** 27 ledger sites moved to `formatPriceExact`; 11 correctly stay on the display formatter (listing prices, the "Was $160 -> now $140" price-drop email, cart _item_ prices — `format.ts` reserves the ledger formatter for "fees, payouts, balances, offers, cart totals and emails", which is totals, not item prices). Both local `formatPrice` copies that shadowed the shared one are gone. | `src/features/email/templates/__tests__/money-formatting.test.ts` — verified to FAIL against the pre-fix code |
| **CF-2** — `OVERLAY_FOCUSABLE_SELECTOR` counted disabled controls, so Tab escaped any dialog whose last control starts disabled | **Fixed.** `:not([disabled])` on button/input/select/textarea, plus `:not([type="hidden"])`.                                                                                                                                                                                                                                                                                                             | `use-overlay.test.ts` — 2 new cases, both verified to fail without the fix                                    |
| `useOverlay` had no overlay stack: a nested dialog's click dismissed its parent on the escrow release path                      | **Fixed.** Module-level stack; only the topmost overlay answers Escape and outside-mousedown. The body scroll lock is now reference-counted so an inner overlay closing no longer releases the page under an open outer one.                                                                                                                                                                             | `use-overlay.test.ts` — 5 new cases, 4 verified to fail without the fix                                       |
| Listing card photo well was a fixed 224px inside a 3-up grid — an ~88px-wide, 224px-tall sliver                                 | **Fixed.** `aspect-ratio: 1`, matching the DS; condition chip moved to the photo's base per the DS; grid drops to 2-up below 375px. Measured square with no control overlap at 320/360/375/390/768/1280.                                                                                                                                                                                                 | `grid.module.scss` + `listing-card.module.scss`; browser-measured                                             |

### Still open on the listing card, and it is SP2's

The condition chip is **106.8px wide** for the longest label ("Poor / For Parts") while the DS's 3-up
grid leaves an **87.7px well at 375px**, so long labels clip inside `.carousel`'s `overflow: hidden`
— it renders as "POOR / FOR PA". This predates the 2026-09-05 fixes and is unchanged by them: the
well's _width_ did not move, only its height. It is a DS conflict rather than a bug — `n-pgrid` is
specified at a ~300px mock width and was never sized for six condition tiers.

**Do not fix it by lifting the chip out of `.carousel`.** That was tried and reverted: the 44px tap
target in `condition-badge.module.scss` is anchored to the chip's top edge _precisely because_ that
box clips, so moving the chip converts a clipped label into one that overflows the card and a tap
target that collides with the title. The real options are a shorter label set at `sm`, a wrapping
chip, or 2-up on phones — a product decision, not a styling one.

Every item names the file and line that proves it is still open. If an item here disagrees with the
code, the code is right — re-verify and strike it.

---

## Owned by no single phase (cross-cutting) — 45 open

### CF-1 · **BLOCKING** · `F3-price-formatter`

Migrate the 38 money-critical formatPrice call sites to formatPriceExact — the payout ledger and all 4 transactional emails are still on the display formatter

The real number is 55 shared `formatPrice(...)` call sites across 26 files (not ~40), of which 38 across 15 files sit on the ledger surfaces format.ts's own doc comment reserves for formatPriceExact ("fees, payouts, balances, offers, cart totals and emails"). Still unmigrated: payout ledger — src/features/orders/components/payout-history/index.tsx:79,81,84; balances — available-balance/index.tsx:33,37 and pending-balance/index.tsx:26; order totals — order-detail-panel/index.tsx:111,116,121 and src/app/(frontend)/dashboard/sales/page.tsx:95; cart — cart-summary/index.tsx:34, cart-item-card/index.tsx:54,55,58, src/app/(frontend)/cart/cart-page.tsx:198,215,324; emails — src/features/email/templates/price-drop.ts:20,21, offer-notification.ts:51, order-released.ts:19; offers — offer-sheet/index.tsx:120,134,169,206,210,214; fee breakdowns — create-wizard/steps/pricing-step.tsx:138,143,150,156, review-step.tsx:67,140,144,148, quick-edit-price/index.tsx:86,142,147. Separately, message-node/listing-node.tsx:16 and offer-bubble/index.tsx:20 each define a private local formatPrice that shadows the shared one entirely.

_Evidence:_ grep -rn 'formatPrice(' src --include=_.ts --include=_.tsx | grep -v **tests** | grep -v utils/format → 55 shared call sites / 26 files; 38 on ledger surfaces across the 15 files listed above. payout-history/index.tsx:79 `{formatPrice(t.amount)}`

### CF-2 · **BLOCKING** · `B2-photo-viewer`

Add :not([disabled]) to OVERLAY_FOCUSABLE_SELECTOR — Tab escapes ship-modal and every overlay whose last control starts disabled

use-overlay.ts:9 is still `'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'`, and the trap at :104-119 compares document.activeElement against querySelectorAll's first/last node. A disabled element can never be activeElement, so when it IS the last node the wrap branch never fires and Tab leaves the dialog for the page behind. This is not hypothetical: ship-modal/index.tsx:104-111 renders its submit as the last focusable with `disabled={!canSubmit}`, which is true on open (empty tracking number), so a keyboard user tabbing off the Carrier select lands outside the modal. Same shape in address-form-modal/index.tsx:190, invite-member-modal/index.tsx:141-142, quick-edit-price/index.tsx:165-166 and offer-sheet/index.tsx:226-227. Modal, SlidePanel and BottomSheet all share the selector. Violates the root CLAUDE.md rule 'All modals must have… focus trap (Tab cycles within modal)'.

_Evidence:_ src/features/shared/hooks/use-overlay.ts:9,104-119; src/features/orders/components/ship-modal/index.tsx:104-111

### CF-3 · **Warning** · `B3-sheet-assignment`

Add returnFocusTo to BottomSheet and delete the 20-line focus-restore workaround AuthModals still carries

useOverlay already accepts `returnFocusTo` (use-overlay.ts:26,54,69-72) and Modal already threads it through (modal/index.tsx:32,44,54). BottomSheet does not: BottomSheetProps (bottom-sheet/index.tsx:15-24) has only title/isOpen/onClose/cta/children/className/initialFocusRef, and its useOverlay call at :37 passes only `{ isOpen, onClose }`. So AuthModals still restores the auth gate's explicit opener itself in an effect — auth-modals/index.tsx:37,47-66, whose own comment says 'Delete it the day BottomSheet grows the prop'. The program spec lists BottomSheet's returnFocusTo among the 16 open exceptions items (2026-09-02-ui-redesign-program.md line ~80).

_Evidence:_ src/components/layout/bottom-sheet/index.tsx:15-24 (no returnFocusTo prop), :37; src/features/shell/components/auth-modals/index.tsx:47-66

### CF-4 · **Warning** · `B2-location-chip`

81 ASCII '--' em dashes across 5 DS doc files will be transcribed verbatim into shipped copy

docs/design/v1/voice-and-tone.md:1 is literally `# Voice & Tone -- Nessi Design System v1`. voice-and-tone.md and components/data-mapping.md contain ZERO real em dashes; every dash in them is ASCII '--'. Any agent copying DS copy verbatim ships '--' where the DS means '—'. Either normalize the extraction or add a note at the top of each affected file.

_Evidence:_ grep -rho -- " -- " docs/design/v1/ → 81 occurrences: diff-report.md 19, extraction.md 16, voice-and-tone.md 9, components/extraction.md 14, components/data-mapping.md 22. grep -rc "—" → voice-and-tone.md:0, components/data-mapping.md:0.

### CF-5 · **Warning** · `B2-inline-banner`

Rule on the info/primary token collision — --color-info-100/200/500/700 are still byte-identical to --color-primary-\*

src/styles/variables/colors.scss:82-85 vs :6-14 — #d6e9e4 / #9ecabb / #1e4a40 / #0e2822 in both ramps. The `info` InlineBanner therefore renders in brand forest green and is indistinguishable from any primary-tinted surface. Needs either a new info hue or an explicit ruling that info reuses brand green. Both the component (inline-banner.module.scss:18-22) and the showcase note (page.tsx:1577) already record it as a known collision awaiting an owner.

_Evidence:_ colors.scss:82 `--color-info-100: #d6e9e4;` vs colors.scss:6 `--color-primary-100: #d6e9e4;` — same for 200/500/700.

### CF-6 · **Warning** · `B2-form-controls`

46 raw <input>/<select>/<textarea> across 32 files still bypass the shared controls (not 39); the address forms are already migrated, the sell wizard is not

Real count: 35 <input>, 7 <select>, 4 <textarea> in 32 files outside src/components/controls (4 of the inputs are type="file" pickers that are not migratable, leaving ~42). Half of the item's stated priority is already done — src/features/addresses/components/address-form-modal/index.tsx has zero raw controls and imports Input, Select and Checkbox (lines 8-10); there is no /checkout route. The sell flow is the live half: src/features/listings/components/create-wizard/ carries exactly ONE aria-describedby in the whole directory (pricing-step.tsx:122). shipping-step.tsx:63-72 and :78-88 are number inputs whose validation error is rendered as an unlinked `<p role="alert">` at :93-97 — no aria-describedby, no aria-invalid.

_Evidence:_ grep -rlE "<(input|select|textarea)\b" src --include=\*.tsx | grep -v components/controls/ | grep -v **tests** → 32 files; occurrence count over those files → 35 input / 7 select / 4 textarea. grep -rn aria-describedby src/features/listings/components/create-wizard/ → 1.

### CF-7 · **Warning** · `B2-accordion`

Make --color-neutral-700 CollapsibleCard's base body color — flat still defaults to 4.27:1 and both flat consumers hand-override it

collapsible-card.module.scss:152 sets the shared `.contentInner { color: var(--color-surface-800) }` and only `.card .contentInner` (:163-165) overrides to `--color-neutral-700`, so every `flat` consumer inherits the failing value. Re-measured: #7a6e62 on `--surface-raised` #f5eddf is 4.27:1 and on `--surface-page` #ede0cb is 3.81:1 — both under the 4.5:1 body-text floor; #524f4a is 7.01:1 and 6.26:1. No user hits it today only because both current flat consumers work around it independently: condition-selector.module.scss:128-134 and listing-detail.module.scss:241-243 each reset to `--color-neutral-700`. Swap the base and let the quieter tone be opt-in.

_Evidence:_ collapsible-card.module.scss:152 (`color: var(--color-surface-800)`) vs :163-165 (`.card .contentInner { color: var(--color-neutral-700) }`); workarounds at condition-selector.module.scss:133 and listing-detail.module.scss:243

### CF-8 · **Warning** · `B2-grid`

Swap the two page-local listing grids on /member/[slug] and /shop/[slug] to ListingGrid

src/app/(frontend)/member/[slug]/page.tsx:176 and src/app/(frontend)/shop/[slug]/page.tsx:152 each wrap `<ListingCard>` in their own `styles.listingGrid` div; neither file imports ListingGrid or Grid. So profile and shop pages keep whatever schedule their own page.module.scss defines and now visibly disagree with browse's 3-up/8px. Each is a one-line swap. Phase note: the route table splits these — /member/[slug] is SP7 (spec:277) and /shop/[slug] is SP5 (spec:275) — so no single phase owns the pair; whichever lands first should take both or the disagreement persists.

_Evidence:_ member/[slug]/page.tsx:176 `<div className={styles.listingGrid}>` wrapping ListingCard at :178; shop/[slug]/page.tsx:152 wrapping ListingCard at :154; neither imports ListingGrid

### CF-9 · **Warning** · `B3-error-state`

Six error-copy declarations still sit on --color-error-500, not one — Input is not the last

The claim is wrong by 5. Still on `--color-error-500`: input.module.scss:150 (`.errorText`), text-area.module.scss:100, select.module.scss:123, checkbox.module.scss:102, radio-button.module.scss:113, and the global `.errorMessage` at src/styles/utilities/forms.scss:11. Only two surfaces moved to `--color-error-700`: inline-banner.module.scss:112 and error-state.module.scss:26. Also correcting the ground for the decision — this is a consistency migration, not an accessibility fix: #b91c1c measures 4.97:1 on `--surface-page` #ede0cb, 5.56:1 on `--surface-raised` #f5eddf and 6.05:1 on `--surface-overlay` #faf7f2, all above the 4.5:1 floor. Migrate all six together or the app keeps two error inks.

_Evidence:_ input.module.scss:150, text-area.module.scss:100, select.module.scss:123, checkbox.module.scss:102, radio-button.module.scss:113, src/styles/utilities/forms.scss:11 vs inline-banner.module.scss:112 and error-state.module.scss:26

### CF-10 · **Warning** · `B3-confirmation-dialog`

Add ariaDescribedBy to Modal and an id to ConfirmationDialog's message — the alertdialog has no description

ModalProps (src/components/layout/modal/index.tsx:7-34) lists isOpen, onClose, children, ariaLabelledBy, ariaLabel, title, role, dismissOnScrim, returnFocusTo — no `ariaDescribedBy` — and the dialog element at :71-72 wires only `aria-labelledby`/`aria-label`. ConfirmationDialog renders `<p className={styles.message}>{message}</p>` with no id (confirmation-dialog/index.tsx:64) inside `role="alertdialog"` (:60), so the APG-recommended description is absent on all four call sites (thread-page.tsx:484, photo-manager/index.tsx:306, order-detail-panel/index.tsx:203, dev showcase). Three lines in Modal plus one `useId` in ConfirmationDialog.

_Evidence:_ modal/index.tsx:7-34 props and :71-72 aria wiring; confirmation-dialog/index.tsx:60 role and :64 unlabeled `<p>`

### CF-11 · **Warning** · `B3-onboarding-banner`

Give InlineBanner's action an href form — ErrorState's banner silently drops a navigating CTA today

inline-banner/index.tsx:9 still types `action?: { label: string; onClick: () => void }` and :56-59 renders a `<button type="button">`. Two consumers pay for it. onboarding-banner/index.tsx:87 fakes navigation with `onClick: () => router.push('/onboarding')`. Worse, error-state/index.tsx:83 DROPS a navigating action on the floor — `const bannerAction = action && 'onClick' in action ? action : undefined` — so `<ErrorState variant="banner" action={{label, href}}>` renders no CTA at all and fails silently, even though ErrorStateAction (:36-38) accepts the href shape. Suggested: `action?: { label: string } & ({ onClick } | { href })`, rendering a next/link `<Link>` with the same `.action` class.

_Evidence:_ inline-banner/index.tsx:9 and :56-59; error-state/index.tsx:36-38 vs the drop at :83; onboarding-banner/index.tsx:87

### CF-12 · **Warning** · `B3-onboarding-banner`

A member with incomplete onboarding sees the identical nudge twice, stacked, on /dashboard

account-hub/index.tsx:312-320 renders `<InlineBanner variant="warning" announce="none" title="Finish setting up your profile" action={{label:'Continue setup', onClick: () => router.push('/onboarding')}}>`, and onboarding-banner/index.tsx:81-89 renders the same variant, the same title string and the same action label as shell chrome above every route — it bails only on `/onboarding` (:74), when dismissed this session, or once `onboarding_completed_at` is set (:81). Both gate on the same condition, so /dashboard shows the nudge twice. Decide which suppresses itself. Phase note: the account hub and the shell strip are both SP1's, so no page-body phase owns this.

_Evidence:_ account-hub/index.tsx:312-320; onboarding-banner/index.tsx:74-89; both keyed on `!member.onboarding_completed_at`

### CF-13 · **Warning** · `B3-sheet-assignment`

Widen BottomSheet's cta to { label, onClick, disabled?, loading? } so the two remaining sheet flows can use the DS footer instead of paying for their own gutter (two flows, not three — flag is now a Modal)

src/components/layout/bottom-sheet/index.tsx:10-13 is still `interface BottomSheetCta { label: string; onClick: () => void }`. Re-derived count: only TWO of the three flows named in the original entry still bypass the footer, because flag moved to a centered Modal (see [4.16]) and no longer uses cta at all. quick-edit-price renders the shared Button in the body (index.tsx:160-169) and pays its own gutter (quick-edit-price.module.scss:7 `padding-bottom: calc(var(--spacing-600) + var(--shell-bottom-safe))`); offer-sheet does the same (index.tsx:218-232 with the comment "BottomSheet's own `cta` prop cannot express a…", offer-sheet.module.scss:132 with the identical gutter calc).

_Evidence:_ src/components/layout/bottom-sheet/index.tsx:10-13; src/features/listings/components/quick-edit-price/index.tsx:160 + quick-edit-price.module.scss:7; src/features/messaging/components/offer-sheet/index.tsx:218 + offer-sheet.module.scss:132; src/features/flags/components/flag-bottom-sheet/index.tsx:117 now renders <Modal>

### CF-14 · Info · `B3-sheet-assignment`

Add the missing **tests** for all 4 sheet components — quick-edit-price, photo-manager, photos-step and flag-bottom-sheet still have none

Verified individually: src/features/listings/components/quick-edit-price/ holds only index.tsx + .module.scss; photo-manager/ holds index.tsx, photo-thumbnail.tsx and .module.scss; create-wizard/steps/ has no **tests** directory at all (and `find src -path '*create-wizard*' -name '*.test.tsx'` returns nothing, so photos-step is untested); src/features/flags/components/flag-bottom-sheet/ holds only index.tsx + .module.scss. The two suites the agent did own are healthy — offer-sheet 10 cases, auth-modals 15, all green.

_Evidence:_ ls of all four directories shows no **tests**; `find src -path '*create-wizard*' -name '*.test.tsx'` → empty

### CF-15 · Info · `B2-modal`

Migrate the 23 Modal call sites across 17 files that still hand-roll a heading onto the `title` prop, then delete the .untitled fallback

The number holds exactly. Excluding the dev showcase there are 25 `<Modal` call sites across 19 files; only 2 pass `title` (flag-bottom-sheet/index.tsx:117 and confirmation-dialog/index.tsx:59), leaving 23 across 17 files: dashboard/account/page.tsx, listing-actions-menu, mark-sold-modal, delete-listing-modal, pending-invites-list, invite-member-modal, custom-role-upsell-modal, shop-deletion-section, shop-members-section (5 modals), shop-details-section, ownership-transfer-section (3), hero-banner-upload, address-form-modal, personal-info, seller-onboarding-modal, ship-modal, avatar-upload. The `.untitled` fallback is still wired at modal/index.tsx:66 and modal.module.scss:108-121. Independently corroborated by placement.md:104 and the program spec's Phase 0 hand-off.

_Evidence:_ per-file count of `<Modal` vs `title=` across the 19 non-showcase importers of '@/components/layout/modal' → 25 call sites, 2 titled, 23 untitled; modal/index.tsx:66

### CF-16 · Info · `B2-slide-panel`

Fold initialFocusRef into useOverlay — BottomSheet migrated anyway and now hand-rolls it in a local rAF effect

The item's premise is falsified — BottomSheet did migrate (see [1.21]) — but the residual work is real and slightly different from what was recorded. useOverlay still exposes no initial-focus option (UseOverlayOptions, use-overlay.ts:12-27, has isOpen/onClose/dismissOnScrim/closeOnEscape/lockScroll/returnFocusTo only), so BottomSheet reimplements it at bottom-sheet/index.tsx:23,44-48 with its own requestAnimationFrame that must be queued after the hook's, and ConfirmationDialog/index.tsx:47-53 duplicates the same rAF trick to land on Cancel. Two copies of a timing-sensitive workaround that belong in the hook.

_Evidence:_ src/features/shared/hooks/use-overlay.ts:12-27 (no initialFocusRef); src/components/layout/bottom-sheet/index.tsx:44-48; src/components/layout/confirmation-dialog/index.tsx:47-53

### CF-17 · Info · `B2-divider`

Two hand-rolled dividers on two different colors remain — not the eight-across-four recorded, and /sell's has since adopted Divider

Re-derived. Divider now has three production consumers: social-proof-strip/index.tsx:4, trust-stat-row/index.tsx:6, and fee-calculator/index.tsx:5 — so the sell/fee-calculator half of this item is already closed. Of the three the item left untouched, two survive as hand-rolled rules on two different colors: desktop-search-dropdown.module.scss:16 `.divider { height: 1px; background-color: var(--color-neutral-200) }` and shop-members-section.module.scss:262 `.menuDivider { height: 1px; background: var(--color-surface-400) }`. Two adjacent candidates are judgment calls rather than swaps: spec-table.module.scss:16 `.rowDivider` is a table row border, and personal-info.module.scss:77 `.sectionDivider` is a flex header underline, not a rule.

_Evidence:_ grep of `.*[Dd]ivider|.*[Ss]eparator` rules across src/\*_/_.module.scss, filtered to actual 1px rules; desktop-search-dropdown.module.scss:16, shop-members-section.module.scss:262

### CF-18 · Info · `B2-button`

48 raw icon-only buttons still hand-roll their own circle instead of using Button's iconOnly (not ~30); the `favorite` candidate no longer exists

Button's `iconOnly` unblock landed (button/index.tsx:57-59 plus the dev-time ariaLabel warning at :90-96), but no call site was converted. A script counting raw <button> elements with an aria-label and no text child finds 48 across src (excluding tests and Button itself). Named candidates that survive: src/components/navigation/sell-fab/index.tsx:41 still hand-rolls its own 48px circle in sell-fab.module.scss; the photo overlay controls at src/components/layout/photo-viewer/index.tsx:106,122,130 and src/features/listings/components/photo-manager/photo-thumbnail.tsx:88,99 do the same. Roughly a dozen of the 48 are internal primitive affordances (modal/toast/bottom-sheet close, stepper pip, toggle, input password reveal) that should stay raw — triage before converting.

_Evidence:_ Script over src/\*_/_.tsx (excl **tests**, controls/button/) matching <button …aria-label…> with no literal text child → 48 hits. `find src -type d -name favorite` returns nothing; the only remaining reference is a stale comment at photo-gallery/**tests**/photo-gallery.test.tsx:33.

### CF-19 · Info · `B2-form-controls`

4 interactive controls still have no Vitest tests — avatar-upload, image-cropper, inline-edit, pill-selector (app-link is now covered, favorite is gone)

The item's stated priority is resolved: app-link now has **tests**/index.test.tsx, and it explicitly pins the contrast-audit ruling at lines 50-52 — `it('draws secondary in accent-800, never the 2.33:1 accent-500')` asserting the variant block contains `color: var(--color-accent-800)` and that the stylesheet contains no --color-accent-500. `src/components/controls/favorite` no longer exists. What remains untested is avatar-upload, image-cropper, inline-edit and pill-selector.

_Evidence:_ Per-directory **tests** check over src/components/controls/: TESTS for app-link, avatar, button, checkbox, input, pagination, quantity-stepper, radio-button, select, tabs, text-area, toggle, tooltip; NO TESTS for avatar-upload, image-cropper, inline-edit, pill-selector. app-link/**tests**/index.test.tsx:50-52.

### CF-20 · Info · `B2-form-controls`

Narrow Input's `type` prop from bare `string` to a union — it is still `type?: string`, and there are 30 <Input> call sites

src/components/controls/input/index.tsx:23 is `type?: string;`, so `type="emial"` typechecks. The prop is load-bearing at :177 (password reveal), :197 (strength meter) and :205 (the toggle button), so the union has to at least cover text/email/password/tel/url/number/search/date. 30 `<Input` call sites across src (15 of them pass an explicit `type=`), so it is its own decision rather than a drive-by — the item's estimate of 19 was low.

_Evidence:_ src/components/controls/input/index.tsx:23 `type?: string;`. grep -rn "<Input" src --include=\*.tsx | grep -v **tests** | wc -l → 30.

### CF-21 · Info · `B2-toast`

Copy pass on the burst flows now that toasts genuinely stack — 128 showToast call sites, up to 3 visible at once

src/components/indicators/toast/context.tsx:45 `setToasts((current) => [...current, queued].slice(-MAX_VISIBLE_TOASTS))` with MAX_VISIBLE_TOASTS = 3 (:33). Bursts that previously collapsed to one pill now show three. The noisiest surfaces by call density are src/app/(frontend)/dashboard/listings/page.tsx (10 showToast calls), shop-settings/shop-members-section (9), shop-settings/shop-details-section (7), then create-wizard/index.tsx and account/personal-info (5 each). Nothing is incorrect — this is a copy review, not a fix.

_Evidence:_ grep -rn "showToast(" src --include=_.tsx --include=_.ts | grep -v **tests** | wc -l → 128 (the item said 127). Per-file counts as listed above.

### CF-22 · Info · `B2-stepper`

Decide whether pending Stepper connectors should be genuinely visible — sand-400 measures 1.30:1 on surface-raised and 1.39:1 on surface-overlay

Re-derived both ratios and they match the item. src/components/layout/stepper/stepper.module.scss:38 `background-color: var(--color-surface-400);` (#e3d1b4, rel. luminance 0.6549). Against --surface-raised = --color-surface-200 #f5eddf (L 0.8635) that is 1.30:1; against --surface-overlay = --color-surface-100 #faf7f2 (L 0.9326) it is 1.39:1. Connectors are aria-hidden decoration and the numbers already convey order, so this is a recorded ruling, not a defect — but the DS's sand-400 cannot reach a visible contrast on a sand ground if a future pass wants one.

_Evidence:_ stepper.module.scss:37-38 (and :175 for the skipped connector); colors.scss:28-31 and :88-90 for the surface tokens.

### CF-23 · Info · `B2-browse`

Give ProgressBar a real size step so Pagination stops thinning it with a descendant selector

src/components/layout/progress-bar/index.tsx:6-12 has no `size` prop and progress-bar.module.scss:36-42 hardcodes `.track { height: 4px }`. src/components/controls/pagination/pagination.module.scss:69-70 reaches through the component boundary with `.progressBar { > [role='progressbar'] { … } }`, and its own comment (:66-68) says so: 'The DS's bar is 3px; the shared ProgressBar ships 4px and has other callers, so it is thinned here rather than in the shared component.' A `size?: 'md' | 'thin'` (4px / 3px) deletes the selector.

_Evidence:_ progress-bar/index.tsx:6-12, progress-bar.module.scss:36-42, pagination.module.scss:66-70, pagination/index.tsx:144-149.

### CF-24 · Info · `B2-browse`

Button still cannot render an anchor — 61 files hold <Button> and every link-shaped CTA restates the pill, starting with EmptyState

src/components/controls/button/index.tsx has no `href` or `as` prop and no ButtonLink exists anywhere in src. The cost is already visible: src/components/layout/empty-state/index.tsx:53-57 renders its navigating CTA as a bare `<Link className={styles.cta}>`, and empty-state.module.scss:66-91 re-draws the primary pill by hand — primary-500 fill, --radius-800, --height-btn-md, the primary-600 hover, and even the same :focus-visible radius workaround Button carries ('the same workaround Button carries', :87-88). Real scope: 184 `<Button` occurrences across 61 files, not 59 call sites.

_Evidence:_ grep for href|as?: in button/index.tsx → nothing; grep -rn ButtonLink src → nothing. empty-state.module.scss:66-91. grep -rl "<Button" src --include=\*.tsx | grep -v **tests** | wc -l → 61.

### CF-25 · Info · `B2-browse`

Decouple the notifications page test from NotificationRow's sr-only wording with a data-\* hook or a documented contract

src/components/indicators/notification-row/index.tsx:51 emits the row's only machine-readable read-state signal: `<span className="sr-only">{`${label} notification, ${isRead ? 'read' : 'unread'}.`}</span>`. src/app/(frontend)/dashboard/notifications/**tests**/notifications-page.test.tsx:79-82 queries rows by that exact phrase — `const ROW = { name: /notification, (read|unread)\./i }` and `const READ_ROW = { name: /notification, read\./i }` — with a comment at :79-81 acknowledging the coupling. Reword the sr-only string and the page tests break.

_Evidence:_ notification-row/index.tsx:51; notifications-page.test.tsx:79-82.

### CF-26 · Info · `B2-browse`

16 stylesheets still hand-roll a centered "nothing here" block that the now-global EmptyState can absorb (not 18)

EmptyState moved to src/components/layout/empty-state/ and only four files consume it: category-browse.tsx, search-results.tsx, notifications-page.tsx and the showcase. The 18 stylesheets carrying an `.empty*`/`.noResults` top-level class net out to 16 real hand-rolled blocks — rating-display.module.scss:75 is an empty STAR and notifications-page.module.scss:92 is now just a wrapper class handed to EmptyState. The 16: cart-page, blocked-members, following, listings-dashboard, thread-page, messages-page, orders-page, sales-page, watchlist-page, member-profile, shop-page, address-list, account-hub, hub-activity, payout-history, ownership-transfer-section. Each repeats display:flex + text-align:center + a large vertical pad.

_Evidence:_ grep -rlE "^\.(empty|emptyState|noResults|noItems|emptyMessage|emptyText|emptyTitle|emptyIcon|emptyBlock)" src --include=\*.module.scss → 18 files; minus rating-display.module.scss:75 and notifications-page.module.scss:92-95 (used at notifications-page.tsx:76-77 as EmptyState's className).

### CF-27 · Info · `B2-browse`

Eyeball the notifications page's new scroll auto-load — it was button-only and Pagination defaults autoLoad to true

src/app/(frontend)/dashboard/notifications/notifications-page.tsx:85 renders `<Pagination onLoadMore={handleLoadMore} hasMore={canLoadMore} isLoading={isFetching}>` with no `autoLoad` prop, and src/components/controls/pagination/index.tsx:69 defaults `autoLoad = true`. The IntersectionObserver at :86-114 fires at a 25% rootMargin. Worth a look specifically because this page also caps at NOTIFICATIONS_MAX (:32-34) and grows `limit` per fetch, so auto-load can walk to the cap in a single scroll — behavior nobody chose for this surface.

_Evidence:_ notifications-page.tsx:85 (no autoLoad); pagination/index.tsx:53-54,69,86-114.

### CF-28 · Info · `B2-notification-row`

Add a token for the 36px round icon/avatar affordance — two components hardcode it and heights.scss has no --size-avatar-xs

src/styles/variables/heights.scss has no avatar size token at all; its 'Sizes' block (:31-38) covers --size-fab, --size-icon-sm/md/lg, --size-dot, --size-dot-lg and --size-grabber-width. src/components/indicators/notification-row/notification-row.module.scss:45-47 hardcodes 36x36 with the comment 'No token names a 36px round affordance; --height-btn-sm is 36px but means a button.' The only other round 36px affordance is src/features/editorial/components/recently-sold-ticker/recently-sold-ticker.module.scss:89-90 — two components, not 'several'.

_Evidence:_ grep -rn "size-avatar" src/styles → nothing. heights.scss:31-38. notification-row.module.scss:45-47; recently-sold-ticker.module.scss:89-90.

### CF-29 · Info · `B2-notification-row`

Decide whether to delete the notification-item adapter and repoint its two consumers at NotificationRow

src/features/notifications/components/notification-item/ still contains only index.tsx and **tests**/. It renders nothing of its own — index.tsx:31-39 forwards straight to NotificationRow and contributes only the mark-read mutation plus the router.push in handleClick (:21-28). Exactly two consumers, as recorded: src/app/(frontend)/dashboard/notifications/notifications-page.tsx:10,90 and src/features/dashboard/components/hub-activity/index.tsx:7,66. Note the counter-argument: it is a legitimate container (domain wiring separated from presentation), so this is a decision, not an obvious deletion.

_Evidence:_ ls -R src/features/notifications/components/notification-item/ → index.tsx, **tests**/index.test.tsx. notification-item/index.tsx:19-40. Consumers at notifications-page.tsx:10,90 and hub-activity/index.tsx:7,66.

### CF-30 · Info · `B2-price-display`

Give Pill a gap: var(--spacing-100) — 1 icon-bearing consumer supplies it itself today

src/components/indicators/pill/pill.module.scss:15-17 still sets `display: inline-flex; align-items: center; justify-content: center` and no `gap`. Re-derived: exactly one production Pill carries an icon — price-display/index.tsx:83-86 (`<HiHeart>` + "N watching") — and it supplies the gap itself at price-display.module.scss:120-123. The other 15 production `<Pill>` call sites are text-only, so nothing breaks today; a `gap` on `.pill` is the better home before the DS's SHOP pill or condition chips gain glyphs.

_Evidence:_ pill.module.scss:15-17 (no gap); price-display/index.tsx:83-86 with price-display.module.scss:121

### CF-31 · Info · `B2-price-display`

Pill still renders a bare span with no role — revisit if it ever carries a live-updating count

src/components/indicators/pill/index.tsx:31-37 returns `<span className={…}>{children}</span>` with no `role` and no live-region wiring. Fine for every current consumer (all 16 render static text), and "12 watching" reads correctly on its own, but a Pill used as a status badge is announced only as its text.

_Evidence:_ src/components/indicators/pill/index.tsx:31-37

### CF-32 · Info · `B3-error-state`

Give EmptyState a headingLevel prop so ErrorState's 404 can compose it and drop its .page\* block

src/components/layout/empty-state/index.tsx:49 hardcodes `<h2 className={styles.message}>{message}</h2>` with no `headingLevel`/`as` prop in EmptyStateProps (:18-29). ErrorState's 404 therefore keeps a parallel implementation — its own `<h1>` at error-state/index.tsx:100 plus six `.page*` rules (`.page`, `.pageIcon`, `.pageHeadline`, `.pageMessage`, `.pageDescription`, `.pageAction`) in error-state.module.scss. This is the last duplicated DS molecule in ErrorState now that the banner variant composes InlineBanner.

_Evidence:_ empty-state/index.tsx:49 and props at :18-29; error-state/index.tsx:96-116; error-state.module.scss `.page*` block incl. :108-136

### CF-33 · Info · `B3-error-state`

Button still cannot render an anchor — exactly 2 stylesheets restate the primary pill verbatim

ButtonProps (src/components/controls/button/index.tsx:10-42) is `Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, …>` — no `href`, no `as`, and `grep -rn ButtonLink src/` returns nothing. Re-derived: the pill is restated for an anchor in exactly two places, and the declaration blocks are identical — empty-state.module.scss:66-86 and error-state.module.scss:108-128 (same `min-height: var(--height-btn-md)`, `--radius-800`, `--color-primary-500`, `--color-primary-600` hover, `text-decoration: none`). `min-height: var(--height-btn-md)` appears in only those two files plus button.module.scss:142. An `href` affordance on Button, or a shared ButtonLink, deletes both.

_Evidence:_ button/index.tsx:10-42 (no href/as); empty-state.module.scss:66-86; error-state.module.scss:108-128; `grep -rn "min-height: var(--height-btn-md)" src --include='*.scss'` returns exactly 3 hits

### CF-34 · Info · `B3-error-state`

ErrorState variant="inline" still has zero production consumers — showcase and tests only

`grep -rn 'variant="inline"' src/` finds ErrorState's inline variant at src/app/(frontend)/dev/components/page.tsx:1669 and three assertions in error-state/**tests**/index.test.tsx:13,18,25 (the fourth hit is AppLink's own `inline` variant at page.tsx:1063, unrelated). No production surface uses it. Keep for now — the DS names it and the component's own doc block (:23-27) explains why field errors must stay Input's job — but if a later phase finds no non-field use, it is a deletion candidate in favor of Input's `.errorText`.

_Evidence:_ `grep -rn 'variant="inline"' src/`: dev/components/page.tsx:1669 plus error-state/**tests**/index.test.tsx:13,18,25 — no production file

### CF-35 · Info · `B3-confirmation-dialog`

Give useOverlay an initialFocusRef option so ConfirmationDialog's hand-rolled rAF focus can go

confirmation-dialog/index.tsx:50-54 still hand-rolls `const frame = requestAnimationFrame(() => cancelRef.current?.focus())` to land on the least destructive action. src/features/shared/hooks/use-overlay.ts has no `initialFocusRef`; the only implementation is BottomSheet's component-level copy of the same effect (bottom-sheet/index.tsx:23, :46-49), consumed by nav-gate-sheet/index.tsx:84 and quick-edit-price/index.tsx:112. Three near-identical rAF effects that one hook option would collapse.

_Evidence:_ confirmation-dialog/index.tsx:50-54; use-overlay.ts has no initialFocusRef; bottom-sheet/index.tsx:23,46-49

### CF-36 · Info · `B3-onboarding-banner`

Lift the session-dismissal machinery into a shared hook only if a second dismissible strip appears

onboarding-banner/index.tsx:12-13 defines `DISMISS_KEY = 'nessi-onboarding-dismissed'` and `DISMISS_EVENT = 'nessi:onboarding-dismissed'`, inherited from the retired NotificationBar. A repo-wide grep finds both names only in that file and its test (**tests**/index.test.tsx:8) — still the sole consumer. No `use-session-dismissal` hook exists anywhere in src. Do not copy the subscribe/getSnapshot/getServerSnapshot trio if a second strip lands; extract it. The hard-coded `getServerSnapshot` returning false (:32-34) is a deliberate SSR hydration guard with its own test, not an oversight.

_Evidence:_ onboarding-banner/index.tsx:12-13, :15-34; `grep -rn "nessi-onboarding-dismissed\|nessi:onboarding-dismissed" src/` returns 3 hits in 2 files, both that component

### CF-37 · Info · `B3-members-trust`

Register a hairline width token — the raw 1px and 1.5px call sites are still raw and no such token exists

src/styles/variables/ contains eight files (animations, colors, heights, radius, shadows, spacing, typography, z-index) and none defines a border/hairline width; heights.scss:18-29 has only layout `--width-*` tokens. The call sites are unchanged: trust-stat-row.module.scss:52 `gap: 1px` inside `.stars`, and verification-badge.module.scss:86 and :103, each `box-shadow: inset 0 0 0 1.5px …`. ConditionBadge uses the same 1.5px edge.

_Evidence:_ src/features/members/components/trust-stat-row/trust-stat-row.module.scss:52; src/features/members/components/verification-badge/verification-badge.module.scss:86,103; no width/hairline token in src/styles/variables/\*.scss

### CF-38 · Info · `B3-sheet-assignment`

Add returnFocusTo to BottomSheet and delete AuthModals' hand-rolled focus-restore effect

src/components/layout/bottom-sheet/index.tsx:15-24 declares { title, isOpen, onClose, cta, children, className, initialFocusRef } — no returnFocusTo — and :36 calls useOverlay({ isOpen, onClose }) without it. The hook already implements the prop including the snapshot-while-open behavior (src/features/shared/hooks/use-overlay.ts:27,54,70-73,84) and Modal already forwards it (src/components/layout/modal/index.tsx:34,46,55). Because of that gap, src/features/shell/components/auth-modals/index.tsx:47-65 still carries the returnFocusRef/wasOpenRef effect and its comment block, which explicitly says "Delete it the day BottomSheet grows the prop". When it lands, pass the store's returnFocusTo to both sheets (index.tsx:133 and :149).

_Evidence:_ src/components/layout/bottom-sheet/index.tsx:15-24,36 (no returnFocusTo) vs src/components/layout/modal/index.tsx:34,46,55 and src/features/shared/hooks/use-overlay.ts:27,54; workaround at src/features/shell/components/auth-modals/index.tsx:47-65

### CF-39 · Info · `B3-sheet-assignment`

Fix auth-modals.module.scss — add .sheetBody, rename .modalHeader to .switchRow, delete the dead > h2 block

The whole file is still the 15-line verbatim move from navbar.module.scss: `.modalHeader` at :4 with the nested `> h2 { margin-bottom: 0; font-size: var(--font-size-900); }` at :11-14, and no `.sheetBody` rule anywhere. All three sub-items are outstanding. The consequences are visible in index.tsx: the SHEET_BODY_GUTTER inline style object at :19 exists only because the class does not (its comment at :15-18 says "It moves into a `.sheetBody` rule the moment that file is in scope"), it is applied at :135 and :155, and `.modalHeader` is still used at :140 for what is now a switch row because BottomSheet renders the heading itself.

_Evidence:_ src/features/shell/components/auth-modals/auth-modals.module.scss:4-15 (entire file; no .sheetBody, .modalHeader unrenamed, > h2 block intact); src/features/shell/components/auth-modals/index.tsx:15-19,135,140,155

### CF-40 · Info · `B3-sheet-assignment`

Rename flag-bottom-sheet to flag-dialog / FlagDialog — the folder, stylesheet and export all still say "bottom sheet" for a centered Modal

src/features/flags/components/flag-bottom-sheet/index.tsx:5 imports Modal and :117 renders `<Modal isOpen={isOpen} onClose={handleClose} title={`Report ${displayType}`}>` closing at :188 — there is no BottomSheet in the file. The names that still contradict it: the folder src/features/flags/components/flag-bottom-sheet/, the file flag-bottom-sheet.module.scss (imported at :11), the interface FlagBottomSheetProps (:23), the export (:36). The two files outside the original owner's scope that a rename touches are both unchanged: src/features/flags/index.ts:1 and src/features/flags/components/flag-trigger/index.tsx:4,36. src/features/flags/CLAUDE.md:69,83,99,119 also still document it as a bottom sheet.

_Evidence:_ src/features/flags/components/flag-bottom-sheet/index.tsx:5,117,188 (Modal) vs the folder/file/export names; src/features/flags/index.ts:1; src/features/flags/components/flag-trigger/index.tsx:4,36

### CF-41 · Info · `B3-sheet-assignment`

No barrel edit is required today — but update src/features/flags/index.ts:1 if the FlagDialog rename in [4.16] is taken (PhotoManager's export is at listings/index.ts:130, not :123)

Re-derived line numbers: src/features/listings/index.ts:130 exports PhotoManager (the entry said :123 — the file has shifted by seven lines), and src/features/flags/index.ts:1 still exports FlagBottomSheet under its old name. Neither of the six components changed its export path or default-export shape, so nothing is broken; the only barrel work is the follow-through on [4.16], which also has to update src/features/flags/components/flag-trigger/index.tsx:4,36.

_Evidence:_ src/features/listings/index.ts:130 `export { default as PhotoManager } from './components/photo-manager';`; src/features/flags/index.ts:1 `export { default as FlagBottomSheet } from '@/features/flags/components/flag-bottom-sheet';`

### CF-42 · Info · `B3-sheet-assignment`

Add the four missing overlay tests — quick-edit-price, photo-manager, photos-step and flag-bottom-sheet still have no **tests** directory at all

Verified: none of the four directories contains a **tests** folder (src/features/listings/components/quick-edit-price/, src/features/listings/components/photo-manager/, src/features/listings/components/create-wizard/steps/, src/features/flags/components/flag-bottom-sheet/). Each changed overlay type in Phase 0 and none is covered. Worth asserting: quick-edit-price focuses its price input on open via initialFocusRef (index.tsx:112 passes initialFocusRef={inputRef}); photo-manager's delete confirmation does not dismiss on a scrim click; photos-step's 'Got it' CTA closes the sheet (photos-step.tsx:72 cta={{ label: 'Got it', … }}); the flag dialog exposes role=dialog with the accessible name from `Report ${displayType}` (flag-bottom-sheet/index.tsx:117) and its radio list is keyboard-reachable.

_Evidence:_ ls of all four component directories returns no **tests**; src/features/listings/components/quick-edit-price/index.tsx:112; src/features/listings/components/create-wizard/steps/photos-step.tsx:72

### CF-43 · Info · `B3-seller-line`

Create src/components/indicators/index.ts and export SellerLine from it — there is still no indicators barrel

src/components/indicators/ contains 13 component folders and no index.ts (src/components/controls/index.ts exists; indicators has no equivalent). Both consumers therefore import SellerLine by deep path: src/features/listings/components/listing-card/index.tsx:15 and src/app/(frontend)/dev/components/page.tsx:74, matching how LocationChip is consumed.

_Evidence:_ `ls src/components/indicators/index.ts` → no such file; imports at src/features/listings/components/listing-card/index.tsx:15 and src/app/(frontend)/dev/components/page.tsx:74

### CF-44 · Info · `B3-seller-line`

Promote SellerLine's card-scale pill override into Pill as size?: 'sm' | 'lg' and delete SellerLine's .badge block

src/components/indicators/pill/index.tsx:25-29 still declares only { color, children, className } — no size prop. SellerLine still shrinks the pill from its own stylesheet through Pill's className: seller-line.module.scss:58 `.root .badge { flex-shrink: 0 }` and :62-66 `.root.sm .badge { min-height: var(--spacing-400); padding-inline: var(--spacing-200); font-size: var(--font-size-100); }`, deliberately selected at (0,2,0) to outrank Pill's single-class `.pill` rule rather than relying on bundle order (documented at :54-56). SellerLine is still the only consumer that needs it.

_Evidence:_ src/components/indicators/pill/index.tsx:25-29; src/components/indicators/seller-line/seller-line.module.scss:54-66

### CF-45 · Info · `B3-seller-line`

Register the two pill-sm token gaps — the ramps still bottom out at 9px type and have no 7px step, so both round up

Both gaps re-confirmed against the live token files. The DS's pill-sm asks for 8px type; src/styles/variables/typography.scss:16 defines --font-size-100: 9px as the smallest step, and seller-line.module.scss:65 uses it. The DS asks for 7px inline padding; src/styles/variables/spacing.scss:9-10 steps --spacing-100: 4px → --spacing-200: 8px with no 7px, and seller-line.module.scss:64 uses --spacing-200. Both round upward, which the stylesheet's comment (:48-52) calls the safe direction.

_Evidence:_ src/styles/variables/typography.scss:16 (9px); src/styles/variables/spacing.scss:9-10 (4px, 8px — no 7px); call sites at src/components/indicators/seller-line/seller-line.module.scss:64-65

---

## SP2 Home+Browse — 9 open

### CF-46 · **Warning** · `B2-grid`

Render the 3-up 8px browse grid at 390px before SP2 signs off — 8 grid instances across 3 route files now use it

grid.module.scss:33-38 gives `[data-preset='listings']` `repeat(3, minmax(0,1fr))` below md and 4 from md; the gutter is `--spacing-200` = 8px (spacing.scss:7) where the old `--spacing-300` was 12px (:8). Re-derived consumer count: 8 `<ListingGrid>` instances across 3 files — category-browse.tsx:51,71,76; search-results.tsx:122,154,159; watchlist-page.tsx:19,59. At 390px with 16px page padding that is roughly a 114px card, against the ~180px ListingCard internals (title, price, condition chip, Swiper carousel) were laid out for. This is DS compliance (the preset's own comment cites extraction.md), not a regression — but the card may need a compact treatment at that width, which is ListingCard's owner's call.

_Evidence:_ grid.module.scss:33-38; spacing.scss:7-8; 8 ListingGrid instances in category-browse.tsx, search-results.tsx, watchlist-page.tsx

### CF-47 · **Warning** · `B2-grid`

Home still uses <Grid columns={4}> — 1 listing per row below 768px against browse's 3

src/app/(frontend)/page.tsx:23 renders `<Grid columns={4}>`. grid.module.scss:11 makes the base `grid-template-columns: minmax(0, 1fr)` and the `[data-columns='4']` rule only applies inside `@include breakpoint(md)` (:41-52), so the home listing strip is single-column on every phone while browse, search, category and watchlist are 3-up. Fix is `preset="listings"` or ListingGrid.

_Evidence:_ src/app/(frontend)/page.tsx:23; grid.module.scss:11 base and :41-52 md-only data-columns rules

### CF-48 · **Warning** · `B3-seller-line`

Join the seller onto the search route — three '_, listing_photos(_)' selects need swapping (the entry said four; the real count is three)

src/app/api/listings/search/route.ts still has no seller join, so the search results grid renders cards with no seller line while browse shows one. Re-derived count: exactly THREE data selects use `'*, listing_photos(*)'` — :106 (primary), :141 (textSearch fallback) and :175 (suggestion path). The other three `.select('*', { count: 'exact', head: true })` calls at :94, :130 and :165 are count-only and must not change. Fix: import LISTING_CARD_SELECT and attachSellers from '@/features/listings/services/listing-seller' (exported at listing-seller.ts:26 and :102), swap the three selects, and return attachSellers(data) instead of the `as ListingWithPhotos[]` casts. Re-check the textSearch fallback branch, which builds its own query.

_Evidence:_ src/app/api/listings/search/route.ts:106,141,175 (grep -c 'listing_photos(\*)' → 3); target helpers at src/features/listings/services/listing-seller.ts:26,102. Also recorded as SP2 item 5 in docs/superpowers/specs/2026-09-02-ui-redesign-program.md:366-370, which independently says three.

### CF-49 · Info · `B2-browse`

Run the inherited endMessage copy "You've seen everything" past the voice-and-tone doc — it ships on /category and /search

Carried over verbatim from the deleted InfiniteScroll. Two production surfaces plus the showcase, both SP2 routes.

_Evidence:_ src/app/(frontend)/category/[slug]/category-browse.tsx:69 and src/app/(frontend)/search/search-results.tsx:152 (also dev/components/page.tsx:1199). Pagination's prop is declared at pagination/index.tsx:52 ('Shown once there is nothing left to load. Omit to say nothing.').

### CF-50 · Info · `B2-watch-toggle`

Eyeball the solid accent-500 saved heart on the listing card — but the card has no gradient hero to fight

WatchButton's saved state fills the circle with `--color-accent-500` (src/features/watchlist/components/watch-button/watch-button.module.scss:56-60), and listing-card/index.tsx:46 renders it positioned top-right at z-20 (listing-card.module.scss:42-47). The item's premise does not hold today: listing-card.module.scss is 92 lines and contains no `gradient`, no `overlay` and no `aspect-ratio` declaration, so the DS's 16:9 gradient hero is not implemented on the card yet. SP2 should still look at the solid accent circle when it rebuilds browse — and, if it adds the gradient hero, re-check it then.

_Evidence:_ watch-button.module.scss:56-60; listing-card/index.tsx:46; listing-card.module.scss:42-47; `grep -n "gradient\|overlay\|aspect-ratio" listing-card.module.scss` returns nothing

### CF-51 · Info · `B3-editorial`

Delete FeaturedListingCard's dead conditionVariant prop or swap the hand-rolled pill for the real ConditionBadge

src/features/editorial/components/featured-listing-card/index.tsx:30 still declares `conditionVariant: string`, :60 still computes `styles['condition' + conditionVariant]`, and :78-80 keeps the guard that only appends the class when it resolves. featured-listing-card.module.scss has no `.conditionX` classes at all — only `.conditionPill` at :105 — so the lookup is always undefined and the prop is inert. The frozen showcase still passes conditionVariant="success" (page.tsx:3079).

_Evidence:_ src/features/editorial/components/featured-listing-card/index.tsx:30,60,78; grep -n condition featured-listing-card.module.scss → only :105 `.conditionPill`. Also already recorded as SP2 item 6 in docs/superpowers/specs/2026-09-02-ui-redesign-program.md:371.

### CF-52 · Info · `B3-editorial`

Add a FeaturedListingCard test asserting the watch button is not inside the title anchor — all five editorial test files still lack coverage of the Phase 0 changes

All five named test files exist and none was extended. src/features/editorial/components/featured-listing-card/**tests**/index.test.tsx has 7 tests (title, price, href, onWatch, aria-pressed x3) and nothing asserting the stretched-link restructure — no test checks that the <button> is outside the <a>, which is the exact invalid-HTML regression the restructure fixed. shop-highlight, recently-sold-ticker, maker-story-block and species-browse-row are likewise unchanged.

_Evidence:_ src/features/editorial/components/featured-listing-card/**tests**/index.test.tsx:20-73 — no assertion involving closest('a'), nesting, or the anchor's contents; the button-related tests only check onWatch and aria-pressed.

### CF-53 · Info · `B3-editorial`

Reword ShopHighlight's CTA to "Visit the shop" and update the test regex that pins the title-case string

src/features/editorial/components/shop-highlight/index.tsx:121 still renders `Visit Shop` inside the CTA <Link>. The blocking test is src/features/editorial/components/shop-highlight/**tests**/index.test.tsx:77-79, which does getByRole('link', { name: /visit shop/i }) — "Visit the shop" does not contain that substring, so the rewording fails until the regex moves with it. MakerStoryBlock's showcase example already uses the target voice (page.tsx ctaLabel="Visit the shop").

_Evidence:_ src/features/editorial/components/shop-highlight/index.tsx:121 and src/features/editorial/components/shop-highlight/**tests**/index.test.tsx:79

### CF-54 · Info · `B3-seller-line`

Decide the card composition that lets the seller name become a /member/{slug} or /shop/{slug} link — it cannot be done from inside listing-card

SellerLine renders the name as a plain <span> (src/components/indicators/seller-line/index.tsx:57-63) and its SellerLineIdentity carries only { name, kind } (:14-18) — no slug. The data is available: ListingSeller in src/features/listings/types/listing.ts:49-50 carries `slug` on both the member and shop arms. The blocker is unchanged: src/features/listings/components/listing-card/index.tsx:34-40 wraps the entire card in an `<a href={`/listing/${listing.id}`}>`, so a nested anchor would be invalid HTML. This is a card-composition question, which the program spec already assigns to SP2 (item 4, "Lay out the rebuilt card").

_Evidence:_ src/components/indicators/seller-line/index.tsx:14-18,57-63 (span, no slug); src/features/listings/types/listing.ts:49-50 (slug present); src/features/listings/components/listing-card/index.tsx:34-40 (whole card is an <a>)

---

## SP3 Listing detail+cart — 2 open

### CF-55 · Info · `B2-watch-toggle`

Move WatchButton inside PhotoGallery and delete the .watchButtonOverlay wrapper — as one change, not two

listing-detail.tsx:144 renders `<PhotoGallery photos title onPhotoTap />` and then :146-149 renders a separate `<div className={styles.watchButtonOverlay}><WatchButton listingId={listing.id} /></div>`. PhotoGalleryProps (photo-gallery/index.tsx:14,20) still takes only `photos`, `title`, `onPhotoTap` — no `listingId`. The double-heart hazard the item warned about is real and the program spec already schedules this to SP3 ('It must be one change, not two', 2026-09-02-ui-redesign-program.md SP3 hand-off item 2).

_Evidence:_ src/app/(frontend)/listing/[id]/listing-detail.tsx:144-149; src/features/listings/components/photo-gallery/index.tsx:20 `export default function PhotoGallery({ photos, title, onPhotoTap })`

### CF-56 · Info · `B2-watch-toggle`

Give PhotoGallery a listingId prop and delete the .watchButtonOverlay wrapper in the same change

src/app/(frontend)/listing/[id]/listing-detail.tsx:144-149 still renders `<PhotoGallery photos title onPhotoTap>` followed by a sibling `.watchButtonOverlay` div holding `<WatchButton listingId={listing.id} />`. PhotoGallery's props (src/features/listings/components/photo-gallery/index.tsx:14-18) are still `{photos, title, onPhotoTap}` — no `listingId`. The overlay rule survives at src/app/(frontend)/listing/[id]/listing-detail.module.scss:43-48 at z-index 21. Must be one change: passing the prop while leaving the overlay reintroduces the double heart. Premise check — the collision is already gone: photo-gallery.module.scss has no `.favorite` rule at all (its only z-index 20 is `.photoCount` at :34). Own-listing views still have no watch affordance (the `!isOwnListing` gate at :145); confirm that is intended.

_Evidence:_ listing-detail.tsx:144-149; photo-gallery/index.tsx:14-18 has no listingId; listing-detail.module.scss:43-48

---

## SP4 Sell — 8 open

### CF-57 · **Warning** · `B3-sheet-assignment`

Change photo-manager.module.scss .bottomSheet to a bottom-only gutter — it double-pads the sheet's sides to 40px

src/features/listings/components/photo-manager/photo-manager.module.scss:257-259 is still `.bottomSheet { padding: var(--spacing-400); }`, and that div is rendered inside a real <BottomSheet> at src/features/listings/components/photo-manager/index.tsx:319-348 (the wrapper is at :324). BottomSheet's own `.body` already pads the sides (bottom-sheet.module.scss:178-186, `padding: 0 var(--spacing-600)`), so the sides total 24px + 16px = 40px — the 40px figure in the original entry re-derives correctly from spacing.scss:9 (--spacing-400: 16px) and :11 (--spacing-600: 24px). Target: `padding: 0 0 calc(var(--spacing-400) + var(--shell-bottom-safe));`.

_Evidence:_ src/features/listings/components/photo-manager/photo-manager.module.scss:257-259; src/features/listings/components/photo-manager/index.tsx:319-348; src/components/layout/bottom-sheet/bottom-sheet.module.scss:181

### CF-58 · **Warning** · `B3-sheet-assignment`

Fix PhotoManager's isTouchDevice hydration hazard — it is computed during render from a window probe

src/features/listings/components/photo-manager/index.tsx:80 still reads `const isTouchDevice = typeof window !== 'undefined' && 'ontouchstart' in window;` at render time, so it is false on the server and possibly true on the client. It gates handleAddClick at :166-172 — true opens the source BottomSheet, false jumps straight to the file picker — meaning the sheet built in Phase 0 hangs off a value React may reconcile away. Should move to a useEffect/useSyncExternalStore-backed state.

_Evidence:_ src/features/listings/components/photo-manager/index.tsx:80 and :166-172

### CF-59 · Info · `B3-sheet-assignment`

Drop photo-manager's .bottomSheet wrapper — it double-pads the picker's sides to 40px inside BottomSheet's own 24px

One of the two reconciliations is resolved and one is not. Resolved: photos-step needs no wrapper because its educational sheet has the 'Got it' CTA (photos-step.tsx:72), so BottomSheet's footer supplies the gutter. Not resolved: photo-manager still wraps its picker options in `<div className={styles.bottomSheet}>` (photo-manager/index.tsx:324), and that rule is `padding: var(--spacing-400)` all round (photo-manager.module.scss:257-259) inside BottomSheet's `.body { padding: 0 var(--spacing-600) }` (bottom-sheet.module.scss:178-187) — 16px + 24px = 40px of side padding, exactly as recorded.

_Evidence:_ src/features/listings/components/photo-manager/photo-manager.module.scss:257-259 + src/features/listings/components/photo-manager/index.tsx:324 vs src/components/layout/bottom-sheet/bottom-sheet.module.scss:181

### CF-60 · Info · `B2-stepper`

Wizard step sequencing is still untested — create-wizard and onboarding have no **tests** at all, and edit-wizard's only test file covers Cancel

src/features/members/components/onboarding/ has no **tests** directory under any of its six subdirectories. src/features/listings/components/create-wizard/ has no **tests** directory. edit-wizard now HAS one, but src/features/listings/components/edit-wizard/**tests**/index.test.tsx contains four tests, all about Cancel and store hydration ('hydrates the store from the listing on mount', 'header Cancel resets the store…', 'footer Cancel takes the same explicit exit', 'renders no main landmark of its own') — none touch sequencing. The local-pickup 4→6 jump at create-wizard/index.tsx:233-237,260-261,270 and the skipped-step derivation at :83-92 remain uncovered. The Stepper primitive itself IS covered: stepper/**tests**/index.test.tsx:53-57 asserts 'Shipping, step 5 of 6 — skipped'.

_Evidence:_ find over onboarding/create-wizard/edit-wizard for **tests** → only edit-wizard/**tests**; its describe blocks at index.test.tsx:95-126.

### CF-61 · Info · `B2-stepper`

Link or de-duplicate STEPPER_LABELS and STEP_LABELS — both are still declared twice, once per wizard, with nothing keeping them in step

src/features/listings/components/create-wizard/index.tsx:43 `const STEPPER_LABELS = ['Photos','Category','Details','Pricing','Shipping','Review']` and :45 `const STEP_LABELS: Record<number,string>`; edit-wizard/index.tsx:32 and :34 are a verbatim copy. STEPPER_LABELS feeds the Stepper (create:88, edit:60); STEP_LABELS feeds the sr-only heading (create:499, edit:212) and the validation toasts (create:160,300 / edit:91). Four declarations, two intentionally-different label sets, no link between them. src/features/listings/CLAUDE.md:236 documents the arrangement but does not enforce it.

_Evidence:_ create-wizard/index.tsx:43,45,88,160,300,499 and edit-wizard/index.tsx:32,34,60,91,212.

### CF-62 · Info · `B2-accordion`

Eyeball the flat accordion hairline at 390px in the create wizard — the "nothing else carries a hairline" premise is wrong

collapsible-card.module.scss:30-32 gives `.flat` a `border-bottom: 1px solid var(--color-surface-500)`, and condition-selector/index.tsx:66-72 renders the guidance panel as `variant="flat"` inside create-wizard/steps/category-condition-step.tsx:32 (SP4's /dashboard/listings/new). The stated worry does not survive checking: the same step already carries hairlines — condition-selector.module.scss:25 puts `border-bottom: 1px solid var(--color-neutral-200)` on every tier row, and :13 boxes the tier list in a 1px `--color-neutral-300` border. So the accordion rule is consistent, not orphaned. All that is left is the live 390px look nobody has run; fold it into SP4's own render pass.

_Evidence:_ collapsible-card.module.scss:30-32; condition-selector/index.tsx:66-72; category-condition-step.tsx:32; existing hairlines at condition-selector.module.scss:13 and :25

### CF-63 · Info · `B2-fee-calculator`

Move the tiered fee rule out of the formatting util — 4 display surfaces read it and nothing validates a price against it

src/features/shared/utils/format.ts:62-70 still hard-codes the business rule inside a currency formatter: `if (priceCents < 1500) return 99; return Math.round(priceCents * 0.06)`. Four production surfaces read it — fee-calculator/index.tsx:92, create-wizard/steps/pricing-step.tsx:86-87, create-wizard/steps/review-step.tsx:35-36, quick-edit-price/index.tsx:101-102 — and nothing validates a listing price against the tier boundary. Not a live money bug: the escrow path never calls it, taking `nessi_fee_cents` from Stripe metadata instead (webhooks/handlers/stripe/payment-intent-succeeded.ts:32, orders/[id]/accept/route.ts:71). This is display-only duplication that wants a pricing module.

_Evidence:_ src/features/shared/utils/format.ts:62-70; call sites at fee-calculator/index.tsx:92, pricing-step.tsx:86-87, review-step.tsx:35-36, quick-edit-price/index.tsx:101-102

### CF-64 · Info · `B3-sheet-assignment`

Delete the dead .guidanceTitle rule from photos-step.module.scss

src/features/listings/components/create-wizard/steps/photos-step.module.scss:85 still defines `.guidanceTitle`, and grep across src/features/listings/ finds no other occurrence — photos-step.tsx no longer contains the <h3> that used it, because BottomSheet (imported at :6, rendered at :68-81) renders the heading now.

_Evidence:_ src/features/listings/components/create-wizard/steps/photos-step.module.scss:85 is the only hit for guidanceTitle in src/features/listings/; photos-step.tsx has no <h3> and renders <BottomSheet> at :68

---

## SP5 Seller+orders — 3 open

### CF-65 · **Warning** · `B2-modal`

Pass dismissOnScrim={false} on the 6 destructive Modal call sites across the 4 named components — none of them do today

The prop exists and defaults to true (modal/index.tsx:29,45), and outside the dev showcase the ONLY production caller passing false is ConfirmationDialog. All four named components still take the dismissing default: delete-listing-modal/index.tsx:29 and mark-sold-modal/index.tsx:49 (`<Modal isOpen onClose ariaLabelledBy>`), shop-deletion-section/index.tsx:61, and ownership-transfer-section/index.tsx:184, :207 and :252 (three modals — transfer step 1, step 2, and cancel). A stray background click silently discards a destructive decision, against the DS's 'confirm destructive — no scrim dismiss' (components/extraction.md:382).

_Evidence:_ grep -rn 'dismissOnScrim' src --include=\*.tsx | grep -v **tests** → only modal/index.tsx, confirmation-dialog/index.tsx:62 and dev/components/page.tsx:2345

### CF-66 · **Warning** · `B2-listing-row`

Pass onDeleteClick from the listings dashboard so swipe-Delete reaches the confirm modal directly

src/app/(frontend)/dashboard/listings/page.tsx:223-228 passes only `onActionsClick` and `onPriceClick`. ListingRow accepts `onDeleteClick?: (listing) => void` (listing-row/index.tsx:29) and falls back to `onActionsClick` when it is absent (:139-143), so the swipe Delete opens the overflow menu instead of the delete confirmation — safe, but not the intended path. The state the handler needs already exists at page.tsx:45-46 (`setOpenModal`, `setTargetListing`) and the `'delete'` modal is already wired at :243.

_Evidence:_ page.tsx:223-228 (no onDeleteClick); listing-row/index.tsx:29 and :139-143 fallback; page.tsx:45-46, :243

### CF-67 · **Warning** · `B3-sheet-assignment`

Keep QuickEditPrice mounted on the listings dashboard and drive isOpen from state — the sheet's 300ms slide-up never plays

src/app/(frontend)/dashboard/listings/page.tsx:267-269 is unchanged: `{targetListing && openModal === 'quick-price' && (<QuickEditPrice listing={targetListing} isOpen onClose={closeModal} />)}`. The component only mounts when already open with isOpen hardcoded true, so BottomSheet paints `.sheet` and `.sheetOpen` in the same first frame and the DS's slide-up transition is lost. Focus, Escape and the scroll lock all still work — this is motion only. The fix is in that page.

_Evidence:_ src/app/(frontend)/dashboard/listings/page.tsx:267-269

---

## SP6 Inbox+Saved — 6 open

### CF-68 · **Warning** · `B2-inline-banner`

Pass announce="none" to the archived/closed-conversation InlineBanner in thread-page — it still announces on every mount

src/app/(frontend)/dashboard/messages/[thread_id]/thread-page.tsx:463-470 renders `<InlineBanner variant="info" title={…archived/closed…} />` with no `announce`. InlineBanner defaults info to 'polite', so index.tsx:41-42 attaches role="status" aria-live="polite" to a static, unchanging banner. Every other production consumer that renders persistent content already passes announce="none" (account-hub/index.tsx:315, message-node/index.tsx:28), and the showcase demonstrates exactly this banner with announce="none" at dev/components/page.tsx:1631.

_Evidence:_ thread-page.tsx:463-470 has no `announce` prop; src/components/indicators/inline-banner/index.tsx:34-35 `const defaultAnnounce = variant === 'error' || variant === 'warning' ? 'assertive' : 'polite'`.

### CF-69 · **Warning** · `B3-onboarding-banner`

Pass announce="none" to the archived/closed thread banner — it announces politely on every mount

thread-page.tsx:462-472 renders `<InlineBanner variant="info" title={thread?.status === 'archived' ? 'This conversation is archived' : 'This conversation is closed'} />` with no `announce`. InlineBanner defaults info to polite (inline-banner/index.tsx:34-42), giving this persistent, static banner `role="status" aria-live="polite"` — it re-announces every time the thread mounts. The `announce` prop exists and its doc comment (:10-15) names exactly this case: "Use 'none' for persistent, static content … so it never announces on load". One-word fix, carried over unfixed from the batch-2 handoff.

_Evidence:_ thread-page.tsx:462-472 (no announce prop); inline-banner/index.tsx:10-15 doc and :34-42 polite default

### CF-70 · **Warning** · `B3-seller-line`

Join the seller onto the watchlist query — the seller embeds must nest inside the listings(...) embed

src/features/watchlist/services/watchlist-server.ts:79 is exactly as recorded: `.select('watched_at, listings(*, listing_photos(*))')`, so the watchlist grid renders cards with no seller line. This is the one case that is not a copy-paste of the search fix: the seller embeds have to go inside the `listings(...)` embed, and attachSeller (listing-seller.ts:69) applies to `row.listings` (read at :92 in the loop that follows) rather than to the row.

_Evidence:_ src/features/watchlist/services/watchlist-server.ts:79 and the `const listing = row.listings;` loop at :91-93; helper at src/features/listings/services/listing-seller.ts:69

### CF-71 · Info · `B2-photo-viewer`

Replace key={index} on image-node's attachment buttons — but the aria-label claim was wrong, it already reports the real count

Half the item is a real finding and half was a misreading, so the title is corrected. Real: image-node.tsx:31 still keys the buttons `key={index}` where each ImageAttachment carries a `url` that would key them stably. Not real: the aria-label at :35 is `View image ${index + 1} of ${Math.min(count, 4)}`, so a two-image message announces 'of 2', not 'of 4' — the cap only bites at 5+ attachments, where the API already limits a message to 4. The residual is the index key plus the readability of the cap.

_Evidence:_ src/features/messaging/components/message-node/image-node.tsx:29-35

### CF-72 · Info · `B2-photo-viewer`

Merge message-thread's two duplicate `import type` statements from the same module (lines 10 and 11)

Unchanged: line 10 is `import type { MessageWithSender } from '@/features/messaging/types/message';` and line 11 is `import type { ImageAttachment } from '@/features/messaging/types/message';` — same specifier, two statements.

_Evidence:_ src/features/messaging/components/message-thread/index.tsx:10-11

### CF-73 · Info · `B3-error-state`

Update follows/CLAUDE.md:274 to say the banner error state renders through InlineBanner

src/features/follows/CLAUDE.md:274 still reads "Error state: `ErrorState` component with `variant="banner"` and retry action". Still accurate at dashboard/following/page.tsx:40, but ErrorState's banner variant now draws nothing of its own — it returns `<InlineBanner variant="error" …>` (error-state/index.tsx:80-92). Cosmetic doc accuracy; the build-agent freeze on feature CLAUDE.md files is over now that Phase 0 is complete.

_Evidence:_ src/features/follows/CLAUDE.md:274; error-state/index.tsx:80-92; dashboard/following/page.tsx:40

---

## SP7 Profiles+entry — 8 open

### CF-74 · **Warning** · `B2-stepper`

On the onboarding card the upcoming Stepper pip's fill is EXACTLY the card background, leaving the circle defined only by a 1.62:1 ring

src/components/layout/stepper/stepper.module.scss:70 sets the pip's ::before to `background-color: var(--surface-overlay)` (comment: 'The wizard header behind this is --surface-raised'). But src/features/members/components/onboarding/onboarding-wizard/onboarding-wizard.module.scss:11 and :25 both set `background: var(--surface-overlay)` — same token, so the fill vanishes into the card. The only thing drawing the circle is the 2px --color-neutral-400 ring (#c8c6c1, L 0.5571) against #faf7f2 (L 0.9326) = 1.62:1. Fixing it means moving either the card ground or the pip fill a step; both files are now in one ownership set.

_Evidence:_ stepper.module.scss:69-70 vs onboarding-wizard.module.scss:11,25; ring color at stepper.module.scss:67 and colors.scss:53.

### CF-75 · **Warning** · `B3-members-trust`

Decide whether all five VerificationBadge variants move to the tinted-chip idiom — two pale chips still sit beside three saturated dark fills

verification-badge.module.scss still splits the set: `.success` (--color-success-500 + white, :62), `.green` (--color-primary-500 + white, :67) and `.maroon` (--color-destructive-500 + white, :72) are saturated fills, while `.orange` (:85, accent-100 ground + accent-800 ink + a 1.5px accent-500 inset edge) and `.neutral` (:102, surface-300 + neutral-700 + surface-700 edge) are pale tinted chips. These render together in a row on a profile, and the showcase proves it — page.tsx:1796 renders all five side by side. A pale chip among dark ones reads as "lesser" or "not yet earned" on a trust surface.

_Evidence:_ src/features/members/components/verification-badge/verification-badge.module.scss:62,67,72 (saturated) vs :85,:102 (tinted); rendered together at src/app/(frontend)/dev/components/page.tsx:1796-1832

### CF-76 · **Warning** · `B3-members-trust`

Give VerificationBadge the tooltip the DS specifies — no tooltip and no prop to carry its copy exist

src/features/members/components/verification-badge/index.tsx:6-12 exposes only { type, label, variant, icon, className } and the render (:20-30) is a plain <span> with a data-type attribute — nothing tappable, nothing announced. docs/design/v1/components/extraction.md:275 still reads "Pill radius, 11px semibold, 6px 12px padding, icon + text. Tap opens tooltip explaining how badge was earned." ConditionBadge already ships the popover-plus-arrow pattern to reuse; the work needs a copy pass in the DS voice for the six badge types named at extraction.md:274.

_Evidence:_ src/features/members/components/verification-badge/index.tsx:6-30 (no tooltip, no tooltip prop) vs docs/design/v1/components/extraction.md:275

### CF-77 · Info · `B3-sheet-assignment`

Move AuthModals' inline SHEET_BODY_GUTTER into a .sheetBody rule and delete the dead `.modalHeader > h2` block

Both consequences survive verbatim. (a) auth-modals/index.tsx:19 still declares `const SHEET_BODY_GUTTER = {...}` as an inline style object, applied at :135 and :155 — the bottom gutter is expressed in TSX rather than in the stylesheet. (b) auth-modals.module.scss is 15 lines total and its `.modalHeader > h2` rule (:11-14, setting margin-bottom and font-size-900) is dead, because BottomSheet renders the heading itself (bottom-sheet/index.tsx:71-73). `.modalHeader` is still used at index.tsx:140 for the Register switch row, so only the nested `> h2` block is dead.

_Evidence:_ src/features/shell/components/auth-modals/index.tsx:17-19,135,155; src/features/shell/components/auth-modals/auth-modals.module.scss:11-14

### CF-78 · Info · `B2-datetime`

Populate members.response_time_hours (the column exists, nothing writes it) and render it through DateTimeDisplay's response-time variant

The item's premise is wrong: members.response_time_hours DOES exist (supabase/migrations/20260319000000_create_profiles_table.sql:34, src/types/database.ts:419). What is missing is a writer — no API route, service or trigger ever sets it, and src/features/members/types/member.ts:17 explicitly excludes it from MemberUpdateInput. So the 'Response Time' stat at src/app/(frontend)/member/[slug]/page.tsx:158-160 is dead on every profile, and where it would render it prints a raw `{n}h` rather than the DS component. The response-time variant (src/components/indicators/date-time-display/index.tsx:36-45, 146-156) has exactly one consumer app-wide and it is the showcase.

_Evidence:_ grep -rn "response-time" src → only src/app/(frontend)/dev/components/page.tsx:1901. grep -rn "response_time_hours" src → database.ts:419/447/475, member/[slug]/page.tsx:158-160, member.ts:17, one test fixture. No write anywhere in src/app/api/.

### CF-79 · Info · `B2-form-controls`

Give the registration form's terms Checkbox a helperText — Checkbox supports it and the field still shows only an error

src/features/auth/components/registration-form/index.tsx:129 is `<Checkbox name="terms" label="I accept the terms and conditions" isRequired />` — no helperText. Checkbox has supported it since Phase 0: src/components/controls/checkbox/index.tsx:11 declares it, :64 wires it into aria-describedby, :104-106 renders it, and it is suppressed when an errorMessage is present so the two never collide.

_Evidence:_ registration-form/index.tsx:129 (no helperText prop); checkbox/index.tsx:11,49,64,104-106.

### CF-80 · Info · `B3-members-trust`

Adopt VerificationBadge and TrustStatRow on a real profile surface — both still render only in /dev/components (the showcase half of this item is done)

Half of this item shipped: the showcase now renders all five variants, not three — page.tsx:1796 is labeled "VerificationBadge — all five" and instantiates success, green, orange, maroon and neutral (:1800-1830). What is still LIVE is adoption. The only importer of either component is the showcase: VerificationBadge at page.tsx:125 and TrustStatRow at page.tsx:126, with no other file in src/ referencing them.

_Evidence:_ grep -rn 'VerificationBadge|TrustStatRow' src/ outside their own directories returns only src/app/(frontend)/dev/components/page.tsx:125,126,1796-1832,2713-2730. Showcase five-variant fix confirmed at page.tsx:1796.

### CF-81 · Info · `B3-members-trust`

Move TrustStatRow's two --color-neutral-200 rules onto the sand ramp so the container edge and stats rule stop being cool gray inside a warm card

trust-stat-row.module.scss:11 `border: 1px solid var(--color-neutral-200)` on the container and :123 `border-top: 1px solid var(--color-neutral-200)` on `.statsRow` are both still cool grays, while the vertical dividers moved to the sand ramp (the comment block at :113 documents the DS's 1px x 32px sand-400 rule). Not a contrast failure — a warm/cool mismatch on the same card.

_Evidence:_ src/features/members/components/trust-stat-row/trust-stat-row.module.scss:11 and :123
