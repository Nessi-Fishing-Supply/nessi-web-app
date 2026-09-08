import FeaturedListingCard from '@/features/editorial/components/featured-listing-card';
import { getFeaturedListing } from '@/features/editorial/services/editorial';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';

/**
 * The front door's hero, and the page's LCP candidate.
 *
 * Renders nothing at all when there is no listing to show — a marketplace with no inventory should
 * look empty rather than broken.
 */
export default async function FeaturedHero() {
  const featured = await getFeaturedListing();
  if (!featured) return null;

  const { listing } = featured;
  const photo = listing.listing_photos?.[0];
  const image = photo?.image_url ?? listing.cover_photo_url;
  if (!image) return null;

  const conditionLabel =
    CONDITION_TIERS.find((tier) => tier.value === listing.condition)?.label ?? listing.condition;

  return (
    <FeaturedListingCard
      title={listing.title}
      price={listing.price_cents}
      sellerName={listing.seller?.name ?? 'Nessi seller'}
      image={image}
      conditionLabel={conditionLabel}
      conditionVariant={listing.condition}
      watcherCount={listing.watcher_count ?? undefined}
      // The badge means "we chose this", so a listing the fallback rule picked does not get it.
      isFeatured={!featured.derived}
      href={`/listing/${listing.id}`}
    />
  );
}
