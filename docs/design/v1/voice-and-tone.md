# Voice & Tone -- Nessi Design System v1

Source: Nessi Design System v2.0 (March 2026)

## Personality

Knowledgeable fishing friend -- not a platform. Earned, specific, tactile.

**Litmus test:** Would a 52-year-old muskie collector or a 26-year-old lure maker read this and think "these people get it"?

---

## Listing Descriptions

**Do:**

> St. Croix Mojo Bass 7'2" MH, fast action. Fished two full seasons -- bass and some pike. No tip damage, guides are clean, cork grip shows normal use at thumb position. Casts a 1/2 oz jig like it was built for it. Because it was.

**Don't:**

> Great rod in excellent condition! Perfect for all bass fishing techniques. A must-have for any serious angler! Don't miss out!

---

## Seller Onboarding

**Do:**

> You know this gear better than we do. Tell buyers what they actually need to know: how long you've had it, how hard you've fished it, anything that affects how it performs. One honest paragraph beats five stars.

**Don't:**

> Welcome to Nessi! Complete your seller profile to start listing your items and reaching thousands of buyers in our growing fishing community!

---

## Marketing Email

**Do:**

> It's April. The bass are shallow, and someone just listed a 7'3" heavy swimbait rod they're not using this season. Probably worth a look.

**Don't:**

> Spring Fishing Season is HERE! Shop the latest pre-owned gear deals and SAVE big! Don't miss out -- listings go fast!

---

## Error Messages

**Do:**

> That listing isn't available anymore -- it either sold or the seller took it down. Worth checking the seller's profile to see what else they've got.

**Don't:**

> Error 404: This listing could not be found. Please try again or contact support.

---

## Empty States

**Do:**

> "Nothing saved yet." -- Tap the heart on any listing. You'll know when the price drops.

**Don't:**

> "No saved items found. Browse our marketplace to find items you love and save them to your wishlist!"

---

## Rules

1. Never expose error codes or technical language to users
2. Never use generic marketplace hype language
3. Never use exclamation marks in promotional copy
4. Use species-specific and gear-specific language -- it proves credibility
5. Be honest about condition -- "one honest paragraph beats five stars"
6. Error messages must be specific, human, and offer a path forward
7. Empty states are marketing moments -- use them to guide, not to complain

---

## UI copy conventions (app chrome)

Settled 2026-12-03 in the consistency sweep; they apply the rules above to buttons, toasts and states.
The capitalization rule was changed by the owner on 2026-12-28 ("I want title case across the site"):
it supersedes the sentence-case guidance this section carried until then. Everything else here stands.

- **Title Case for names, sentence case for sentences.** Every button, label, tab, menu item,
  heading and dialog title is in Title Case — "Like New", "Shop Settings", "Back to Dashboard" —
  with the small words small ("Add to Cart", "More from This Shop"). Body copy, helper text and error
  messages stay in sentence case, and so does a title that is an error, a question ("Delete this
  listing?") or ends in punctuation ("Pay now."). A short title that makes a statement is still a
  title: "Your Order Shipped", "You Blocked Dana Rivers". Proper nouns keep their own spelling (Nessi, Stripe, a shop's
  name). The full rule is in the root `AGENTS.md`, "Capitalization".
- **No exclamation marks** in product copy, not only in promotion. "Listing Published", not
  "Listing Published!".
- **Success toasts** state the result: the thing, then what happened to it — "Listing Published",
  "Address Removed", "Counter-Offer Sent". Never "successfully". The same goes for
  a toast that makes a statement: "You Blocked Dana Rivers".
- **Error toasts and banners** lead with what did not happen, in sentence case: "Couldn’t save your
  profile", "Couldn’t load your orders" (never "Couldn’t Save Your Profile"). Never "Something went
  wrong", "Failed to …", "Unable to …" or "Oops". The second line says what to do: "Check your
  connection and try again." A retry button reads "Try Again".
- **No "Please".** Ask directly: "Try again.", "Choose how you want to sell."
- **Name the control, not the gesture.** Never "click"; "tap" only where the surface is touch-only.
- **Nouns.** A thing for sale is a _listing_ (or _gear_, in a sentence); a line in a cart or an
  order is an _item_. A buyer's record is an _order_, a seller's is a _sale_. A business is a
  _shop_, never a store. The saved-listings page is _Saved_ (the code says watchlist; people never
  see that word).
- **A deleted account** is "Former Member", everywhere (`memberDisplayName` in
  `src/features/members/utils/format-name.ts`).
