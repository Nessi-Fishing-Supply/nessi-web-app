import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ViewerTimeZoneProvider } from '@/components/indicators/local-date';
import { getViewerTimeZone } from '@/features/shared/services/viewer-time-zone';
import { getShopOwnerProfileServer } from '@/features/shops/services/shop-server';
import { getListingsByShopServer } from '@/features/listings/services/listing-server';
import Storefront from '@/features/shops/components/storefront';
import {
  applyShopListingQuery,
  getStockedCategories,
  parseShopListingQuery,
} from '@/features/shops/utils/shop-listing-query';
import { getReviewsForSubjectServer } from '@/features/reviews/services/review-server';
import type { Shop } from '@/features/shops/types/shop';
import { loadShopPage } from './load-shop-page';

/**
 * The page's address on the public site, for the canonical link and the structured data. Null
 * when the app's public URL is not configured: there is no `metadataBase`, so a relative
 * canonical would resolve against whatever host served the request.
 */
function shopUrl(slug: string): string | null {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '');
  return base ? `${base}/shop/${slug}` : null;
}

/**
 * What a search result or a shared link says about the shop: its own description, else its
 * tagline, else a plain line. Never invented copy about what it sells.
 */
function shopSummary(shop: Shop): string {
  return (
    shop.description?.trim() ||
    shop.tagline?.trim() ||
    `${shop.shop_name} on Nessi: browse fishing gear and tackle.`
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  // The same cached lookup as the layout and the page: a missing shop, or one whose owner and
  // the viewer have blocked each other, has no metadata to leak.
  const loaded = await loadShopPage(slug);
  if (!loaded) return { title: 'Shop Not Found' };
  const { shop } = loaded;

  const description = shopSummary(shop);
  const tagline = shop.tagline?.trim();
  // The banner is the page's picture; the logo stands in for a shop that has none.
  const image = shop.hero_banner_url ?? shop.avatar_url;
  // The share card leads with the shop's own line when it has one.
  const cardDescription = tagline || description;
  // A sorted or filtered view (`?sort=`, `?category=`) is the same page as the plain shop URL.
  const url = shopUrl(shop.slug);

  return {
    title: shop.shop_name,
    description,
    ...(url && { alternates: { canonical: url } }),
    openGraph: {
      title: shop.shop_name,
      description: cardDescription,
      ...(url && { url }),
      ...(image && { images: [{ url: image, alt: `${shop.shop_name} on Nessi` }] }),
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title: shop.shop_name,
      description: cardDescription,
      ...(image && { images: [image] }),
    },
  };
}

/**
 * schema.org `Store` for the shop: name, description, image, URL, and the aggregate rating only
 * when it has reviews (a rating with no reviews is invalid markup and an invented score).
 */
function storeJsonLd(shop: Shop): string {
  const reviews = shop.review_count ?? 0;
  const image = shop.hero_banner_url ?? shop.avatar_url;
  const url = shopUrl(shop.slug);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: shop.shop_name,
    description: shopSummary(shop),
    ...(url && { url }),
    ...(image && { image }),
    ...(shop.avatar_url && { logo: shop.avatar_url }),
    ...(reviews > 0 &&
      typeof shop.average_rating === 'number' && {
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: Number(shop.average_rating.toFixed(2)),
          reviewCount: reviews,
          bestRating: 5,
          worstRating: 1,
        },
      }),
  };
  // `<` is escaped so shop-written text can never close the script element.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  // The layout has already 404'd a missing shop; this is the same cached lookup.
  const loaded = await loadShopPage(slug);
  if (!loaded) notFound();
  const { shop, currentUserId } = loaded;

  const [allListings, owner, firstReviews, rawQuery, viewerTimeZone] = await Promise.all([
    getListingsByShopServer(shop.id),
    getShopOwnerProfileServer(shop.owner_id),
    getReviewsForSubjectServer('shop', shop.id),
    searchParams,
    getViewerTimeZone(),
  ]);

  // In-shop sort and category filter (M6), carried in the URL. The chips and the collection
  // tiles are built from what this shop actually stocks, so neither can empty the grid.
  const stocked = getStockedCategories(allListings);
  const query = parseShopListingQuery(rawQuery, stocked);
  const listings = applyShopListingQuery(allListings, query);

  return (
    // Dates paint in the viewer's own zone on the server, so hydration never changes them.
    <ViewerTimeZoneProvider zone={viewerTimeZone}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: storeJsonLd(shop) }} />
      <Storefront
        shop={shop}
        owner={owner}
        allListings={allListings}
        listings={listings}
        query={query}
        stocked={stocked}
        firstReviews={firstReviews}
        currentUserId={currentUserId}
      />
    </ViewerTimeZoneProvider>
  );
}
