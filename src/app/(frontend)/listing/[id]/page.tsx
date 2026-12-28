import { notFound } from 'next/navigation';
import { formatPrice } from '@/features/shared/utils/format';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import { ViewerTimeZoneProvider } from '@/components/indicators/local-date';
import { getViewerTimeZone } from '@/features/shared/services/viewer-time-zone';
import ListingDetail from './listing-detail';
import { loadListingPage } from './load-listing-page';
import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  // The same per-request lookup the page makes, so a listing hidden by a block (from the shop's
  // owner, for a shop listing) has no title either.
  const loaded = await loadListingPage(id);
  if (!loaded) {
    return { title: 'Listing Not Found' };
  }
  const { listing } = loaded;

  const conditionTier = CONDITION_TIERS.find((t) => t.value === listing.condition);
  const conditionLabel = conditionTier?.label ?? listing.condition;
  const title = `${listing.title} — ${conditionLabel}`;

  const price = formatPrice(listing.price_cents);
  const description = listing.description
    ? listing.description.slice(0, 160)
    : `${listing.title} — ${price} on Nessi`;

  const image = listing.cover_photo_url;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      ...(image && { images: [{ url: image }] }),
    },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The layout has already 404'd a missing listing; this is the same cached lookup.
  const loaded = await loadListingPage(id);
  if (!loaded) notFound();
  const { listing, currentUserId, offersUnavailable } = loaded;

  const { seller, ...listingData } = listing;

  const viewerTimeZone = await getViewerTimeZone();

  return (
    // "Listed" and "Sold" dates paint in the viewer's own zone on the server, so hydration never
    // changes them (they used to read "Nov 20" and then "Nov 19").
    <ViewerTimeZoneProvider zone={viewerTimeZone}>
      <ListingDetail
        listing={listingData}
        seller={seller}
        currentUserId={currentUserId}
        offersUnavailable={offersUnavailable}
      />
    </ViewerTimeZoneProvider>
  );
}
