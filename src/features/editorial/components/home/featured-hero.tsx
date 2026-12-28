import HomeHero from '@/features/editorial/components/home-hero';
import { getFeaturedListing } from '@/features/editorial/services/editorial';
import { coverFocus, photoFocus } from '@/features/listings/utils/photo-focus';

/**
 * The front door's opening plate, and the page's LCP candidate.
 *
 * Renders nothing when there is no listing to show — a marketplace with no inventory should look
 * empty rather than broken.
 */
export default async function FeaturedHero() {
  const featured = await getFeaturedListing();
  if (!featured) return null;

  const { listing } = featured;
  const first = listing.listing_photos?.[0];
  const image = first?.image_url ?? listing.cover_photo_url;
  if (!image) return null;

  return (
    <HomeHero
      listing={listing}
      image={image}
      focus={first?.image_url ? photoFocus(first) : coverFocus(listing)}
      // The badge means "we chose this", so a listing the fallback rule picked does not get it.
      isFeatured={!featured.derived}
    />
  );
}
