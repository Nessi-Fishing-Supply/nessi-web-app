/**
 * Editorial — the maker layer. Seven molecules that sit outside the transaction: the maker story,
 * the shop highlight, the species row, the two social-proof surfaces, the recently-sold ticker and
 * the featured card.
 *
 * The barrel exists because until now every consumer imported these by deep path, which is how a
 * feature ends up with two of something. Components only — this domain has no services, hooks or
 * types of its own.
 */
export { default as FeaturedListingCard } from './components/featured-listing-card';
export { default as MakerStoryBlock } from './components/maker-story-block';
export { default as PriceDropAlert } from './components/price-drop-alert';
export { default as RecentlySoldTicker } from './components/recently-sold-ticker';
export { default as ShopHighlight } from './components/shop-highlight';
export { default as SocialProofStrip } from './components/social-proof-strip';
export { default as SpeciesBrowseRow } from './components/species-browse-row';
export type { SpeciesItem } from './components/species-browse-row';
