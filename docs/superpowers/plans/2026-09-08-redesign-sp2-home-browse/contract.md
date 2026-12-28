# SP2 interface contract

Every name and type that crosses a stage boundary. A step file may add private helpers; it may not
change anything here without updating this file first.

Existing interfaces are recorded as **verified 2026-09-08** so a later stage does not have to
re-derive them — but re-read before editing, because an earlier SP2 stage may have moved them.

## Existing, verified — consume as-is

| Symbol                      | Module                                           | Shape                                                                                                                                                              |
| --------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ListingWithPhotos`         | `@/features/listings/types/listing`              | `seller` is **optional** by design — most queries do not join it                                                                                                   |
| `ListingSeller`             | `@/features/listings/types/listing`              | `{ kind:'member'; name; slug; avatar_url } \| { kind:'shop'; name; slug; avatar_url; is_verified }`                                                                |
| `SellerLineIdentity`        | `@/components/indicators/seller-line`            | `{ name: string; kind: 'member' \| 'shop' }` — `ListingSeller` is assignable to it                                                                                 |
| `SellerLine`                | `@/components/indicators/seller-line`            | `{ seller?: SellerLineIdentity \| null; size?: 'sm' \| 'md'; className? }`                                                                                         |
| `ConditionBadge`            | `@/features/listings/components/condition-badge` | `{ condition: ListingCondition; size?: 'sm' \| 'md' }` — holds internal tooltip state                                                                              |
| `PriceDisplay`              | `@/features/listings/components/price-display`   | `{ price /* cents */; originalPrice?; watcherCount?; belowAvgLabel?; variant?; context?; className? }`                                                             |
| `ListingGrid`               | `@/features/listings/components/listing-grid`    | `{ children }` — wraps `Grid preset="listings"`                                                                                                                    |
| `Grid` preset `listings`    | `@/components/layout/grid`                       | 2-up base, **3-up from `sm` (375px)**, 4-up from `md` (768px), 8px gutter                                                                                          |
| `LISTING_CARD_SELECT`       | `@/features/listings/services/listing-seller`    | `` `*, listing_photos(*), ${LISTING_SELLER_SELECT}` ``                                                                                                             |
| `attachSellers`             | `@/features/listings/services/listing-seller`    | `(rows) => ListingWithPhotos[]`                                                                                                                                    |
| `useSearchFilters`          | `@/features/listings/hooks/use-search-filters`   | returns `{ filters, setFilter, removeFilter, clearAllFilters, hasActiveFilters, activeFilterCount }`; writes the URL with `router.replace(..., { scroll: false })` |
| `useSearchListingsInfinite` | `@/features/listings/hooks/use-search`           | query key includes `q` — stale responses cannot paint                                                                                                              |
| `ShellConfig`               | `@/features/shell/config/routes`                 | `{ activeTab; bottomBar; topBar; topBarDesktop; detailTitle?; backHref?; backLabel? }`                                                                             |
| `MINIMAL_FLOW`              | `@/features/shell/config/routes`                 | `{ bottomBar:false; topBar:'minimal'; topBarDesktop:'minimal' }` — onboarding, `/auth/`, invite, shop transfer                                                     |
| Breakpoints                 | `@/styles/mixins/breakpoints`                    | `xs 320 · sm 375 · md 768 · lg 1024 · xl 1280`                                                                                                                     |
| `--shell-bottom-inset`      | `src/styles/globals.scss`                        | pill clearance + safe area; **the footer must clear it**                                                                                                           |
| Motion tokens               | `src/styles/variables/animations.scss`           | `--duration-100…500`, `--easing-{out,in,spring,linear}`; `globals.scss` already ships a global reduced-motion reset                                                |

## Stage 1 produces — `ListingCard`

```ts
// src/features/listings/components/listing-card/index.tsx
interface ListingCardProps {
  listing: ListingWithPhotos;
  /** LCP candidate only. Sets `priority` on the first photo. */
  priority?: boolean;
  /** `comfortable` (default) is the md+ card. `compact` is the 3-up phone card. */
  density?: 'comfortable' | 'compact';
}
export default function ListingCard(props: ListingCardProps): JSX.Element;
```

Guarantees stages 3–5 rely on:

- Root is an `<article>`, **not** an `<a>`. The title carries the only card-wide link, via a
  stretched `::after`. The seller name is a sibling `<a>` at a higher z-index.
- No `onClick` handler on the link — ⌘-click, ctrl-click and middle-click work.
- No React state for hover.
- Photos are a CSS scroll-snap strip. **Swiper is not imported.**
- `density="compact"` renders the condition as a dot; the full condition label survives in the
  accessible name.

## Stage 2 produces — editorial data

```ts
// src/features/editorial/types.ts
export interface FeaturedListing {
  listing: ListingWithPhotos;
  /** true when this came from the fallback rule rather than an is_featured flag. */
  derived: boolean;
}
export interface HighlightShop {
  slug: string;
  shopName: string;
  tagline: string;
  identityTags: string[];
  avatarUrl: string | null;
  heroImage: string | null;
  rating: number;
  salesCount: number;
  previewItems: { image: string; price: number }[];
}
export interface MakerStory {
  id: string;
  quote: string;
  narrative: string;
  author: string;
  imageUrl: string;
  imageCaption: string | null;
  shopSlug: string;
  shopName: string;
}
export interface RecentSale {
  id: string;
  title: string;
  price: number;
  thumbnail: string;
  soldAt: string;
}
export interface MarketplaceStats {
  label: string;
  value: string;
}
```

```ts
// src/features/editorial/services/editorial.ts — all server-only, all fallback-aware,
// all return null/[] rather than throwing, so one dead block never takes the page down.
export async function getFeaturedListing(): Promise<FeaturedListing | null>;
export async function getHighlightShop(): Promise<HighlightShop | null>;
export async function getMakerStories(limit?: number): Promise<MakerStory[]>;
export async function getRecentSales(limit?: number): Promise<RecentSale[]>;
export async function getMarketplaceStats(): Promise<MarketplaceStats[]>;
```

Schema added in stage 2:

| Table/column                                  | Notes                                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `listings.is_featured boolean not null false` | partial index `WHERE is_featured AND status='active'`                                                   |
| `shops.is_featured boolean not null false`    |                                                                                                         |
| `shops.tagline text`                          | ShopHighlight's quote — the seller's own words                                                          |
| `shops.identity_tags text[] not null '{}'`    |                                                                                                         |
| `maker_stories`                               | `shop_id → shops(id) ON DELETE CASCADE`; public SELECT where `is_published`; **no public write policy** |

## Stage 3 produces — reveal

```tsx
// src/components/layout/reveal/index.tsx
interface RevealProps {
  children: ReactNode;
  /** Stagger index within an entering batch. Capped at 6 by the component. */
  index?: number;
  className?: string;
}
export default function Reveal(props: RevealProps): JSX.Element;
```

**Fail-open is the contract.** The hidden state lives under `[data-reveal='ready']`, which the
component sets on mount. No JS → no attribute → no hidden state → content visible. A step file that
moves the hidden state out from under that attribute has broken the contract.

## Stage 4 produces — results surface

```tsx
// src/features/listings/components/results-grid/index.tsx
interface ResultsGridProps {
  listings: ListingWithPhotos[];
  isLoading: boolean;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  total?: number;
  /** Rendered when listings is empty and not loading. */
  empty: ReactNode;
  /** Shown once nothing is left to load. Omit to say nothing. */
  endMessage?: string;
}
export default function ResultsGrid(props: ResultsGridProps): JSX.Element;
```

Consumed by `BrowseSearch` (stage 4) and `category-browse` (stage 5).

## Stage 5 produces — footer

`ShellConfig` gains one field. Adding it with a default keeps every existing route row untouched:

```ts
export interface ShellConfig {
  // …existing fields unchanged…
  /** Site footer. Defaults true; MINIMAL_FLOW sets it false. */
  footer: boolean;
}
```

```tsx
// src/components/layout/footer/index.tsx
export default function Footer(): JSX.Element;
```

Mounted by `AppShell` as a sibling **after** `</main>` — a footer is not inside the main landmark —
and before `<BottomTabBar>`. It must clear `--shell-bottom-inset` or the floating pill covers it.
