// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { FLAG_REASONS, FLAG_TARGET_TYPES } from '@/features/flags/constants/reasons';
import { LISTING_ATTRIBUTES } from '@/features/listings/config/attributes';
import { CATEGORY_FACETS, SHARED_FACETS } from '@/features/listings/config/facets';
import { SPECIES_LIST } from '@/features/listings/config/species';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import { DASHBOARD_TAB_LABELS, LISTING_STATUS_LABELS } from '@/features/listings/constants/status';
import { SELLER_LISTING_SORTS } from '@/features/listings/utils/seller-listings';
import { SPECIES_OPTIONS, TECHNIQUE_OPTIONS } from '@/features/members/types/onboarding';
import { STATUS_LABELS, TIMELINE_STEPS } from '@/features/orders/types/order';
import { FISHING_STYLES } from '@/features/personalization/config/fishing-styles';
import { DASHBOARD_TITLES, TABS } from '@/features/shell/config/routes';

import { isTitleCase, looksLikeSentence, titleCase } from '../title-case';

/**
 * The capitalization rule (root `AGENTS.md`, "Capitalization"): anything that names a page, a
 * section, a thing or an action is in Title Case. This guard reads the labels the product is
 * built from where they are exported as data (navigation, page titles, categories, conditions,
 * statuses, sort and filter options) and fails on one that is not. It does not read JSX: button
 * labels are checked by `src/libs/ui-copy`, and the rest is a review matter.
 *
 * Adding a label list? Add it to `LABELS` below. A stored value (a select option saved on a
 * listing, a member's own text) is data, not a label, and does not belong here.
 */
const labelsOf = (rows: readonly { label: string }[]) => rows.map((row) => row.label);

const LABELS: Record<string, string[]> = {
  'shell TABS': labelsOf(TABS),
  'shell DASHBOARD_TITLES': Object.values(DASHBOARD_TITLES),
  'listings LISTING_CATEGORIES': labelsOf(LISTING_CATEGORIES),
  'listings CONDITION_TIERS': CONDITION_TIERS.flatMap((tier) => [tier.label, tier.shortLabel]),
  'listings LISTING_STATUS_LABELS': Object.values(LISTING_STATUS_LABELS),
  'listings DASHBOARD_TAB_LABELS': Object.values(DASHBOARD_TAB_LABELS),
  'listings SELLER_LISTING_SORTS': labelsOf(SELLER_LISTING_SORTS),
  'listings SPECIES_LIST': labelsOf(SPECIES_LIST),
  'listings LISTING_ATTRIBUTES': Object.values(LISTING_ATTRIBUTES).flatMap(labelsOf),
  'listings CATEGORY_FACETS': [...Object.values(CATEGORY_FACETS).flat(), ...SHARED_FACETS].flatMap(
    (facet) => [facet.label, ...(facet.kind === 'range' ? labelsOf(facet.buckets) : [])],
  ),
  'orders STATUS_LABELS': Object.values(STATUS_LABELS),
  'orders TIMELINE_STEPS': labelsOf(TIMELINE_STEPS),
  'flags FLAG_REASONS': labelsOf(FLAG_REASONS),
  'flags FLAG_TARGET_TYPES': labelsOf(FLAG_TARGET_TYPES),
  'members SPECIES_OPTIONS': labelsOf(SPECIES_OPTIONS),
  'members TECHNIQUE_OPTIONS': labelsOf(TECHNIQUE_OPTIONS),
  'personalization FISHING_STYLES': labelsOf(FISHING_STYLES),
};

describe('titleCase', () => {
  it('capitalizes every word except the small ones', () => {
    expect(titleCase('Add to cart')).toBe('Add to Cart');
    expect(titleCase('Shop by category')).toBe('Shop by Category');
    expect(titleCase('More from this shop')).toBe('More from This Shop');
    expect(titleCase('Create an account')).toBe('Create an Account');
    expect(titleCase('New with tags')).toBe('New with Tags');
    expect(titleCase('Questions & offers')).toBe('Questions & Offers');
  });

  it('always capitalizes the first and the last word, and the word after a colon or a dash', () => {
    expect(titleCase('what this is for')).toBe('What This Is For');
    expect(titleCase('Sold by')).toBe('Sold By');
    expect(titleCase('Price: low to high')).toBe('Price: Low to High');
    expect(titleCase('Delivered — check it over')).toBe('Delivered — Check It Over');
    expect(titleCase('Poor / for parts')).toBe('Poor / For Parts');
    expect(titleCase('8:1 and up (fastest)')).toBe('8:1 and Up (Fastest)');
  });

  it('capitalizes the particle of a phrasal verb', () => {
    expect(titleCase('Sign in to check out')).toBe('Sign In to Check Out');
    expect(titleCase('Set up payouts')).toBe('Set Up Payouts');
    expect(titleCase('Finish setting up your profile')).toBe('Finish Setting Up Your Profile');
    expect(titleCase('Back to cart')).toBe('Back to Cart');
  });

  it('keeps both parts of a hyphenated compound, and a small word inside one small', () => {
    expect(titleCase('Price-drop alerts')).toBe('Price-Drop Alerts');
    expect(titleCase('Step-by-step')).toBe('Step-by-Step');
  });

  it('leaves brands, acronyms, digits and a unit after a number alone', () => {
    expect(titleCase('Ship with USPS')).toBe('Ship with USPS');
    expect(titleCase('Pickup ZIP code')).toBe('Pickup ZIP Code');
    expect(titleCase('9 ft 5 wt rods')).toBe('9 ft 5 wt Rods');
    expect(titleCase('Sell on eBay')).toBe('Sell on eBay');
    expect(titleCase('accent-500 fills')).toBe('accent-500 Fills');
  });

  it('is stable: a Title Case label is left as it is', () => {
    for (const label of ['Add to Cart', 'Sign In', 'How Buying Works', 'Just for You']) {
      expect(isTitleCase(label)).toBe(true);
    }
    expect(isTitleCase('Add to cart')).toBe(false);
  });
});

describe('looksLikeSentence', () => {
  it('reads end punctuation, a second sentence or a long run as a sentence', () => {
    expect(looksLikeSentence('Pay now. The seller is paid when you have it.')).toBe(true);
    expect(looksLikeSentence('What happens if it never arrives?')).toBe(true);
    expect(looksLikeSentence('Finding where you are…')).toBe(true);
    expect(looksLikeSentence('Add to Cart')).toBe(false);
  });
});

describe('the labels the product is built from', () => {
  it('finds labels in every list it reads (an empty list would pass silently)', () => {
    for (const [source, labels] of Object.entries(LABELS)) {
      expect(labels.length, source).toBeGreaterThan(0);
    }
  });

  it('are in Title Case', () => {
    const offenders = Object.entries(LABELS).flatMap(([source, labels]) =>
      labels
        .filter((label) => !isTitleCase(label))
        .map((label) => `${source}: "${label}" should be "${titleCase(label)}"`),
    );
    expect(offenders).toEqual([]);
  });
});
