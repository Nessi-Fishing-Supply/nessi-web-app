import { cache } from 'react';
import { getJustListed, getMakerStories } from '@/features/editorial/services/editorial';

// Server only by way of the editorial service it wraps (which imports 'server-only').

/** How many listings "Just Listed" fetches: three rows of three on a tablet, its fullest grid. */
export const HOME_LISTING_LIMIT = 9;

/**
 * Home's newest listings, once per request. "Just Listed" renders them, and the rows further down
 * read the same answer to avoid showing a listing the page has already shown.
 */
export const loadJustListed = cache(async () => getJustListed(HOME_LISTING_LIMIT));

/**
 * The maker story Home runs, once per request. The story block renders it, and the featured-shop
 * block reads the same answer so it can feature a different shop.
 */
export const loadMakerStories = cache(async () => getMakerStories(1));
