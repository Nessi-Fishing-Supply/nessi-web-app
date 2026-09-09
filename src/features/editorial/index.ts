/**
 * Editorial — the maker layer. The molecules that sit outside the transaction: the maker story,
 * the shop highlight, the price-drop surfaces and the recently-sold ticker.
 *
 * Four, down from seven. `FeaturedListingCard`, `SocialProofStrip` and `SpeciesBrowseRow` were
 * retired on 2026-09-09 — see the table in this feature's CLAUDE.md for why each one went. The
 * barrel exists because consumers used to import these by deep path, which is how a feature ends
 * up with two of something.
 */
export { default as MakerStoryBlock } from './components/maker-story-block';
export { default as PriceDropAlert } from './components/price-drop-alert';
export { default as RecentlySoldTicker } from './components/recently-sold-ticker';
export { default as ShopHighlight } from './components/shop-highlight';
