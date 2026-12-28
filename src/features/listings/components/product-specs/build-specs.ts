import { pickSpecHighlights } from '@/features/listings/config/attribute-display';
import { getCategoryLabel } from '@/features/listings/constants/category';
import { searchFiltersToParams } from '@/features/listings/services/search-params';
import type { Listing } from '@/features/listings/types/listing';
import { getFulfillmentOptions, pickupLocationLabel } from '@/features/listings/utils/fulfillment';
import { formatListingAttributes } from '@/features/listings/utils/listing-attributes';

export interface SpecItem {
  key: string;
  label: string;
  value: string;
  /** Set when the value is something a buyer can browse by: it links into search. */
  href?: string;
}

export interface SpecGroup {
  id: 'basics' | 'specifications' | 'delivery';
  title: string;
  items: SpecItem[];
}

export interface ProductSpecsData {
  /** The "at a glance" tiles: empty when the listing has too few to be a summary. */
  highlights: SpecItem[];
  /** Everything the tiles do not already say, under plain headings. No group is ever empty. */
  groups: SpecGroup[];
}

export type ProductSpecsListing = Pick<
  Listing,
  | 'brand'
  | 'model'
  | 'category'
  // Not read here (see below); kept so a caller can hand over the listing it already has.
  | 'condition'
  | 'attributes'
  | 'location_city'
  | 'location_state'
  | 'shipping_paid_by'
  | 'local_pickup'
>;

/**
 * A listing's facts, sorted for the Product specs section: the tiles, then what it is (brand,
 * model, category), the category's own specifications, and where it is. Links use only what the
 * browse pages already read: `q` on `/search` for a brand, and the category page for a category.
 *
 * Condition is not here. The listing page says it twice already, as the badge over the title and
 * in its own Condition section directly under this one, where the tier is explained.
 */
export function buildProductSpecs(listing: ProductSpecsListing): ProductSpecsData {
  const brand = listing.brand?.trim();
  const model = listing.model?.trim();
  const attributes = formatListingAttributes(listing.category, listing.attributes);
  const place = pickupLocationLabel(listing);

  const basics: SpecItem[] = [];
  if (brand) {
    basics.push({
      key: 'brand',
      label: 'Brand',
      value: brand,
      href: `/search?${searchFiltersToParams({ q: brand })}`,
    });
  }
  if (model) basics.push({ key: 'model', label: 'Model', value: model });
  if (listing.category) {
    basics.push({
      key: 'category',
      label: 'Category',
      value: getCategoryLabel(listing.category),
      href: `/category/${listing.category}`,
    });
  }

  // City and state only: a listing never names a street.
  const delivery: SpecItem[] = [];
  if (place) delivery.push({ key: 'location', label: 'Location', value: place });
  if (getFulfillmentOptions(listing).pickup) {
    delivery.push({ key: 'local_pickup', label: 'Local Pickup', value: 'Yes' });
  }

  // The list never repeats the tiles wholesale. When every spec the listing has is already a tile,
  // a Specifications group would be the same values twice, a few pixels apart, so it is left out.
  // It is there whenever it adds something: no tiles, or more specs than the tiles hold (and then
  // it is complete, so nobody has to read two places to find one spec).
  const highlights = pickSpecHighlights(listing.category, attributes);
  const specifications = highlights.length === attributes.length ? [] : attributes;

  const groups: SpecGroup[] = [
    { id: 'basics', title: 'Basics', items: basics },
    { id: 'specifications', title: 'Specifications', items: specifications },
    { id: 'delivery', title: 'Shipping & Location', items: delivery },
  ];

  return { highlights, groups: groups.filter((group) => group.items.length > 0) };
}
