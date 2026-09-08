import HomeHero from '@/features/editorial/components/home-hero';
import { getFeaturedListing } from '@/features/editorial/services/editorial';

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
  const image = listing.listing_photos?.[0]?.image_url ?? listing.cover_photo_url;
  if (!image) return null;

  return (
    <HomeHero
      listing={listing}
      image={image}
      // The badge means "we chose this", so a listing the fallback rule picked does not get it.
      isFeatured={!featured.derived}
    />
  );
}
