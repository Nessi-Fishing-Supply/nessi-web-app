# Step 1: Card foundations

Part of [`../2026-09-08-redesign-sp2-home-browse.md`](../2026-09-08-redesign-sp2-home-browse.md) —
read its Global Constraints and Execution rules first. The interface contract is
[`contract.md`](./contract.md). Spec:
[`../../specs/2026-09-08-redesign-sp2-home-browse-design.md`](../../specs/2026-09-08-redesign-sp2-home-browse-design.md).

**Produces:** a rebuilt `ListingCard` — DS composition (square photo, price, title, seller), a CSS
scroll-snap photo strip with no Swiper, an `<article>` root with a stretched title link and a real
seller link, no anchor hijack, no hover state, and a `compact` density for the 3-up phone grid.

**Closes:** CF-46 (3-up at 390px), CF-50 (saved heart on the card), CF-54 (seller-line link).

**Nothing else changes.** Every consumer — home, search, category, watchlist, member, shop — keeps
passing `{ listing, priority }` and compiles untouched; `density` is optional and defaults to
`comfortable`.

## The layering problem, decided once

A stretched link (`.title a::after { inset: 0 }`) covers the card so the whole surface is clickable.
That overlay also intercepts **touch-drag**, so a scroll-snap photo strip underneath it cannot be
swiped. The resolution, which every task below assumes:

| Layer                                           | z-index | Why                                                                                                                                                                                                                                                                       |
| ----------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stretched `::after` on the title link           | 1       | Makes dead space clickable                                                                                                                                                                                                                                                |
| Photo scroller                                  | 2       | Above the overlay so it can be swiped                                                                                                                                                                                                                                     |
| Per-slide link (`aria-hidden`, `tabindex="-1"`) | —       | Tapping a photo still opens the listing; a drag scrolls instead, because browsers do not fire `click` after a scroll gesture. Hidden from assistive tech because the title link already names the destination — a visible duplicate would make every card announce twice. |
| WatchButton, seller link                        | 3       | Must beat both                                                                                                                                                                                                                                                            |

## Task 1.1: Replace Swiper with a CSS scroll-snap photo strip

**Files:**

- Modify: `src/features/listings/components/listing-card/index.tsx`
- Modify: `src/features/listings/components/listing-card/listing-card.module.scss`
- Test: `src/features/listings/components/listing-card/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `ListingWithPhotos` (`@/features/listings/types/listing`).
- Produces: no Swiper import anywhere in the module; photos render as `.slide` children of a
  `.photos` scroller.

- [ ] **Step 1: Write the failing test**

Append to `__tests__/index.test.tsx`:

```tsx
it('renders every photo as a scroll-snap slide and imports no carousel library', () => {
  const { container } = renderCard(
    makeListing({
      listing_photos: [
        { id: 'p1', thumbnail_url: '/a.webp', image_url: '/a.webp' },
        { id: 'p2', thumbnail_url: '/b.webp', image_url: '/b.webp' },
      ],
    }),
  );
  // Two slides, one scroller, and no Swiper in the tree.
  expect(container.querySelectorAll('[data-slide]')).toHaveLength(2);
  expect(container.querySelectorAll('[data-photos]')).toHaveLength(1);
  expect(container.querySelector('.swiper')).toBeNull();
});

it('gives the photo links no accessible presence, so a card announces one destination', () => {
  renderCard(
    makeListing({
      listing_photos: [{ id: 'p1', thumbnail_url: '/a.webp', image_url: '/a.webp' }],
    }),
  );
  // The title link is the only one exposed; photo links are hidden and unfocusable.
  const links = screen.getAllByRole('link');
  expect(links.filter((l) => l.getAttribute('href') === '/listing/l1')).toHaveLength(1);
});
```

If `renderCard` / `makeListing` helpers do not already exist in the file, add them at the top:

```tsx
function makeListing(overrides: Partial<ListingWithPhotos> = {}): ListingWithPhotos {
  return {
    id: 'l1',
    title: 'Shimano Stradic 2500',
    price_cents: 14000,
    condition: 'good',
    listing_photos: [],
    ...overrides,
  } as ListingWithPhotos;
}

function renderCard(listing: ListingWithPhotos, props = {}) {
  return render(<ListingCard listing={listing} {...props} />);
}
```

- [ ] **Step 2: Run the test and watch it fail**

Run: `pnpm vitest run --no-file-parallelism "listing-card"`
Expected: FAIL — `data-slide` matches 0 elements, because slides are Swiper's today.

- [ ] **Step 3: Replace the carousel**

In `index.tsx` delete these imports entirely:

```tsx
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
```

Replace the `<Swiper>…</Swiper>` block with:

```tsx
<div className={styles.photos} data-photos>
  {photos.map((photo, index) =>
    photo.thumbnail_url || photo.image_url ? (
      <a
        key={photo.id || index}
        href={`/listing/${listing.id}`}
        className={styles.slide}
        data-slide
        aria-hidden="true"
        tabIndex={-1}
      >
        <Image
          src={photo.thumbnail_url || photo.image_url}
          alt=""
          fill
          sizes="(max-width: 375px) 45vw, (max-width: 768px) 30vw, 300px"
          style={{ objectFit: 'cover' }}
          priority={priority && index === 0}
        />
      </a>
    ) : null,
  )}
</div>
```

`alt=""` is correct here and not an oversight: the title link already names the listing, so a
per-photo alt would make a screen reader read the same product three times.

In `listing-card.module.scss`, delete the `:global(.swiper)` block and its
`stylelint-disable`/`enable` pair, and replace `.slide` with:

```scss
.photos {
  position: relative;

  // Above the title's stretched ::after (z-index 1), or the overlay swallows the touch-drag and
  // the strip cannot be swiped at all.
  z-index: 2;
  display: flex;
  aspect-ratio: 1;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  overscroll-behavior-x: contain;

  &::-webkit-scrollbar {
    display: none;
  }
}

.slide {
  position: relative;
  flex: 0 0 100%;
  height: 100%;
  scroll-snap-align: center;
}
```

- [ ] **Step 4: Run the tests**

Run: `pnpm vitest run --no-file-parallelism "listing-card"`
Expected: PASS.

- [ ] **Step 5: Prove Swiper left the browse bundle**

Run: `grep -rn "swiper" src/features/listings/components/listing-card/`
Expected: no output.

- [ ] **Step 6: Gates and commit**

```bash
pnpm exec prettier --write "src/features/listings/components/listing-card/index.tsx" "src/features/listings/components/listing-card/listing-card.module.scss" "src/features/listings/components/listing-card/__tests__/index.test.tsx"
pnpm exec eslint "src/features/listings/components/listing-card/index.tsx" && pnpm exec stylelint "src/features/listings/components/listing-card/listing-card.module.scss" && pnpm typecheck
git add src/features/listings/components/listing-card
git commit -m "refactor(listing-card): swap Swiper for a CSS scroll-snap photo strip"
```

## Task 1.2: `<article>` root, stretched title link, real seller link, no anchor hijack

**Files:**

- Modify: `src/features/listings/components/listing-card/index.tsx`
- Modify: `src/features/listings/components/listing-card/listing-card.module.scss`
- Test: `src/features/listings/components/listing-card/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `ListingSeller` (`@/features/listings/types/listing`) — carries `slug` and `kind`.
- Produces: the card root is an `<article>`; `ListingCard` renders no `onClick`; the seller name is
  an `<a>` to `/member/{slug}` or `/shop/{slug}`.

- [ ] **Step 1: Write the failing tests**

```tsx
it('is an article, not an anchor, so the seller link is valid HTML', () => {
  const { container } = renderCard(makeListing());
  expect(container.querySelector('article')).not.toBeNull();
  expect(container.querySelector('a > a')).toBeNull();
});

it('leaves the title link unhijacked, so modified clicks can open a new tab', () => {
  renderCard(makeListing());
  const link = screen.getByRole('link', { name: 'Shimano Stradic 2500' });
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true });
  link.dispatchEvent(event);
  // preventDefault would strip ⌘-click of its "open in new tab" meaning.
  expect(event.defaultPrevented).toBe(false);
});

it('links a member seller to their profile and a shop to its shop page', () => {
  renderCard(
    makeListing({
      seller: { kind: 'member', name: 'Dana Rivers', slug: 'dana-rivers', avatar_url: null },
    }),
  );
  expect(screen.getByRole('link', { name: /Dana Rivers/ })).toHaveAttribute(
    'href',
    '/member/dana-rivers',
  );

  cleanup();
  renderCard(
    makeListing({
      seller: {
        kind: 'shop',
        name: 'Osprey Tackle',
        slug: 'osprey-tackle',
        avatar_url: null,
        is_verified: true,
      },
    }),
  );
  expect(screen.getByRole('link', { name: /Osprey Tackle/ })).toHaveAttribute(
    'href',
    '/shop/osprey-tackle',
  );
});
```

- [ ] **Step 2: Run and watch them fail**

Run: `pnpm vitest run --no-file-parallelism "listing-card"`
Expected: FAIL — the root is an `<a>`, `preventDefault` is called, and the seller renders as a
`<span>`.

- [ ] **Step 3: Restructure**

Delete `useRouter`, the `handleViewDetails` handler, `useState`, `isHovered` and both mouse handlers.
The component becomes:

```tsx
export default function ListingCard({
  listing,
  priority = false,
  density = 'comfortable',
}: ListingCardProps) {
  const photos = listing.listing_photos ?? [];
  const seller = listing.seller;
  const sellerHref = seller
    ? `/${seller.kind === 'shop' ? 'shop' : 'member'}/${seller.slug}`
    : null;

  return (
    <article className={styles.card} data-density={density}>
      {/* photo strip from Task 1.1 goes here, unchanged */}
      <div className={styles.contentWrapper}>
        <PriceDisplay price={listing.price_cents} context="card" className={styles.price} />
        <h3 className={styles.title}>
          <Link href={`/listing/${listing.id}`} className={styles.titleLink}>
            {listing.title}
          </Link>
        </h3>
        {seller && sellerHref ? (
          <Link href={sellerHref} className={styles.sellerLink}>
            <SellerLine seller={seller} className={styles.seller} />
          </Link>
        ) : null}
      </div>
    </article>
  );
}
```

Add `import Link from 'next/link';` and
`import PriceDisplay from '@/features/listings/components/price-display';`. Remove the now-unused
`formatPrice` import — `PriceDisplay` owns money formatting.

Price moves **above** the title, which is the DS's card order and the composition the program spec
assigns to SP2.

Stylesheet — replace the `.card` cursor/hover block and add the layering:

```scss
.card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-400);
  width: 100%;
  padding: var(--spacing-300);
  border-radius: var(--radius-600);
  box-shadow: 0 0 0 0 transparent;
  transition: var(--transition-basic);

  // :hover, not React state. The old card held useState per instance purely to toggle this, which
  // is 32 state updates per pointer traverse on a browse grid.
  &:hover,
  &:focus-within {
    box-shadow: var(--shadow-500);
  }
}

.titleLink {
  color: inherit;
  text-decoration: none;

  // The stretched link: makes the whole card clickable without nesting anchors.
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
  }
}

.sellerLink {
  position: relative;

  // Above the stretched ::after, or the card link swallows it.
  z-index: 3;
  min-width: 0;
  color: inherit;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}
```

Raise the two overlaid controls inside `.carousel` from `z-index: 20` to `z-index: 3` — they only
ever needed to beat the photo strip and the stretched link, and 20 was a guess.

- [ ] **Step 4: Run the tests**

Run: `pnpm vitest run --no-file-parallelism "listing-card"`
Expected: PASS.

- [ ] **Step 5: Prove no consumer broke**

Run: `pnpm typecheck && pnpm vitest run --no-file-parallelism "listing"`
Expected: PASS. Every call site still passes `{ listing, priority }`.

- [ ] **Step 6: Gates and commit**

```bash
pnpm exec prettier --write "src/features/listings/components/listing-card/"
pnpm exec eslint "src/features/listings/components/listing-card/index.tsx" && pnpm exec stylelint "src/features/listings/components/listing-card/listing-card.module.scss"
git add src/features/listings/components/listing-card
git commit -m "feat(listing-card): DS composition, a real seller link, and an unhijacked anchor"
```

## Task 1.3: `compact` density for the 3-up phone grid

**Files:**

- Modify: `src/features/listings/components/listing-card/index.tsx` (props only)
- Modify: `src/features/listings/components/listing-card/listing-card.module.scss`
- Test: `src/features/listings/components/listing-card/__tests__/index.test.tsx`

**Interfaces:**

- Produces: `density?: 'comfortable' | 'compact'`, surfaced as `data-density` on the root. Compact
  renders the condition as a dot **without losing the label from the accessible name**.

- [ ] **Step 1: Write the failing test**

```tsx
it('keeps the full condition label in the accessible name at compact density', () => {
  const { container } = renderCard(makeListing({ condition: 'poor' }), { density: 'compact' });
  expect(container.querySelector('article')).toHaveAttribute('data-density', 'compact');
  // The label is what clips visually; it must survive for assistive tech.
  expect(screen.getByText(/Poor/i, { selector: '.sr-only, [class*="srOnly"]' })).toBeTruthy();
});
```

- [ ] **Step 2: Run and watch it fail**

Run: `pnpm vitest run --no-file-parallelism "listing-card"`
Expected: FAIL — `density` is not a prop yet.

- [ ] **Step 3: Implement**

Add `density` to `ListingCardProps` exactly as the contract specifies, default `'comfortable'`, and
put it on the root as `data-density={density}` (already written in Task 1.2's snippet).

In the stylesheet, scope the compact rules to the attribute — one component, one variant, not a fork:

```scss
.card[data-density='compact'] {
  gap: var(--spacing-200);
  padding: var(--spacing-200);

  .title {
    font-size: var(--font-size-400);
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  .price {
    font-size: var(--font-size-600);
  }

  // The chip is 107px wide for "Poor / For Parts" against an ~88px well at 375px, so it clipped to
  // "POOR / FOR PA". A dot cannot clip. The label moves to the accessible name rather than being
  // shortened, so the information is kept rather than thrown away.
  .conditionBadge {
    width: var(--spacing-300);
    height: var(--spacing-300);
    padding: 0;
    border-radius: var(--radius-circle);
    overflow: hidden;
    text-indent: -100vw;
  }
}
```

In `index.tsx`, render the condition with an always-present accessible label:

```tsx
<span className={styles.conditionBadge}>
  <ConditionBadge condition={listing.condition} size="sm" />
  <span className="sr-only">{CONDITION_LABELS[listing.condition]}</span>
</span>
```

Import `CONDITION_LABELS` from wherever `ConditionBadge` sources its labels; if it has no exported
map, export one from `condition-badge/index.tsx` rather than duplicating the strings.

- [ ] **Step 4: Run the tests**

Run: `pnpm vitest run --no-file-parallelism "listing-card"`
Expected: PASS.

- [ ] **Step 5: Gates and commit**

```bash
pnpm exec prettier --write "src/features/listings/components/listing-card/"
pnpm exec eslint "src/features/listings/components/listing-card/index.tsx" && pnpm exec stylelint "src/features/listings/components/listing-card/listing-card.module.scss" && pnpm typecheck
git add src/features/listings/components/listing-card src/features/listings/components/condition-badge
git commit -m "feat(listing-card): a compact density that stops the condition chip clipping"
```

## Task 1.4: Browser verification

**Files:** none changed unless a defect is found.

- [ ] **Step 1: Run the suite and the gates**

```bash
pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run
```

- [ ] **Step 2: Measure in a real browser**

`pnpm dev -p 3000`, then at **320, 375 and 390** on `/search?q=reel`:

- `document.documentElement.scrollWidth <= clientWidth` — no horizontal overflow
- Every card control (watch button, condition, links) ≥ 44×44
- The condition indicator does not clip
- The photo strip scrolls horizontally and snaps
- ⌘-click on a title opens a new tab

- [ ] **Step 3: Record the numbers**

Paste the measured rects into the commit body. A number from a tool is a claim, not a measurement —
this program has been burned twice by trusting a script's green.

- [ ] **Step 4: Commit**

```bash
git commit --allow-empty -m "test(listing-card): browser-measured at 320/375/390"
```
