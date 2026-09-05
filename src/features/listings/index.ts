// Utils
export {
  formatPrice,
  formatPriceExact,
  calculateFee,
  calculateNet,
} from '@/features/shared/utils/format';

// Constants
export type { ConditionTier } from './constants/condition';
export { CONDITION_TIERS, CATEGORY_PHOTO_GUIDANCE } from './constants/condition';
export type { CategoryEntry } from './constants/category';
export { LISTING_CATEGORIES, getCategoryLabel, getCategoryIcon } from './constants/category';

// Types
export type {
  Listing,
  ListingInsert,
  ListingUpdate,
  ListingStatus,
  ListingWithPhotos,
  ListingDraft,
  ListingCondition,
  ListingCategory,
  SellerProfile,
  ShopProfile,
  SellerIdentity,
  ListingSeller,
  ListingDetailData,
} from './types/listing';
export type {
  ListingPhoto,
  ListingPhotoInsert,
  ListingPhotoUpdate,
  UploadResult,
} from './types/listing-photo';
export type { SearchFilters, AutocompleteSuggestion, SearchSuggestion } from './types/search';
export type {
  RecommendationContext,
  RecommendationsParams,
  RecommendationsResponse,
  SimilarParams,
  SellerParams,
  AlsoLikedParams,
} from './types/recommendation';

// Services
export { uploadListingPhoto, deleteListingPhoto } from './services/listing-photo';
export {
  LISTING_CARD_SELECT,
  LISTING_SELLER_SELECT,
  attachSeller,
  attachSellers,
} from './services/listing-seller';
export type { ListingFilters, PaginatedListings } from './services/listing';
export {
  searchListings,
  getAutocompleteSuggestions,
  trackSearchSuggestion,
} from './services/search';
export {
  getListings,
  getListingById,
  getSellerListings,
  getDrafts,
  createListing,
  createDraft,
  updateListing,
  deleteListing,
  deleteDraft,
  updateListingStatus,
  incrementViewCount,
} from './services/listing';
export { getRecommendations } from './services/recommendation';

// Hooks
export { useUploadListingPhoto, useDeleteListingPhoto } from './hooks/use-listing-photos';
export {
  useListings,
  useListing,
  useSellerListings,
  useDrafts,
  useCreateListing,
  useCreateDraft,
  useUpdateListing,
  useDeleteListing,
  useDeleteDraft,
  useUpdateListingStatus,
  useIncrementViewCount,
} from './hooks/use-listings';
export { useListingsInfinite } from './hooks/use-listings-infinite';
export { useSearchListingsInfinite, useTrackSearchSuggestion } from './hooks/use-search';
export { useAutocomplete } from './hooks/use-autocomplete';
export { useDebouncedValue } from './hooks/use-debounced-value';
export { useSearchFilters } from './hooks/use-search-filters';
export { useRecommendations } from './hooks/use-recommendations';

// Server Services
export {
  getListingByIdServer,
  getListingWithSellerServer,
  getListingsByMemberServer,
  getListingsByShopServer,
  getActiveListingsServer,
} from './services/listing-server';
export { getRecommendationsServer } from './services/recommendation-server';

// Stores
export { default as useCreateWizardStore } from './stores/create-wizard-store';

// Validations
export {
  photosSchema,
  categoryConditionSchema,
  detailsSchema,
  pricingSchema,
  shippingSchema,
  STEP_SCHEMAS,
} from './validations/listing';

// Config
export { CATEGORY_MAP, VALID_CATEGORY_SLUGS, getCategoryBySlug } from './config/categories';
export type { CategoryConfig } from './config/categories';
export { SPECIES_LIST } from './config/species';
export type { Species } from './config/species';
export { US_STATES } from './config/us-states';

// Components
export { default as ListingCard } from './components/listing-card';
export { default as PhotoManager } from './components/photo-manager';
export { default as ConditionBadge } from './components/condition-badge';
export { default as ConditionSelector } from './components/condition-selector';
export { default as ConditionFilter } from './components/condition-filter';
export { default as CategorySelector } from './components/category-selector';
export { default as PhotoGallery } from './components/photo-gallery';
export { default as SellerStrip } from './components/seller-strip';
export { default as ExpandableSection } from './components/expandable-section';
export { default as ListingGrid } from './components/listing-grid';
export { default as ListingSkeleton } from './components/listing-skeleton';
export { default as ListingRow } from './components/listing-row';
export { default as PriceDisplay } from './components/price-display';
export type { PriceDisplayVariant, PriceDisplayContext } from './components/price-display';
export { default as FeeCalculator } from './components/fee-calculator';
export type { FeeComparisonRow } from './components/fee-calculator';
export { default as SortSelect } from './components/sort-select';
export { default as Autocomplete } from './components/autocomplete';
export { default as SearchOverlay } from './components/search-overlay';
export { default as FilterPanel } from './components/filter-panel';
export { default as FilterChip } from './components/filter-chip';
export { default as FilterChips } from './components/filter-chips';
export { default as CategoryFilter } from './components/category-filter';
export { default as PriceRangeFilter } from './components/price-range-filter';
export { default as BooleanFilter } from './components/boolean-filter';
export { default as StateFilter } from './components/state-filter';
export { default as SpeciesFilter } from './components/species-filter';
export { default as ListingTypeFilter } from './components/listing-type-filter';
export { default as SimilarItemsStrip } from './components/similar-items-strip';
export { default as AlsoLikedStrip } from './components/also-liked-strip';
export { default as MoreFromSellerStrip } from './components/more-from-seller-strip';
