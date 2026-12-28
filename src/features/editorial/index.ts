/**
 * Editorial — the maker layer. The molecules that sit outside the transaction: the maker story
 * and the shop highlight.
 *
 * Two, down from seven. `FeaturedListingCard`, `SocialProofStrip` and `SpeciesBrowseRow` were
 * retired on 2026-09-09, and `PriceDropAlert` and `RecentlySoldTicker` on 2026-12-28 (no page
 * rendered either) — see the table in this feature's AGENTS.md for why each one went. The
 * barrel exists because consumers used to import these by deep path, which is how a feature ends
 * up with two of something.
 */
export { default as MakerStoryBlock } from './components/maker-story-block';
export { default as ShopHighlight } from './components/shop-highlight';
