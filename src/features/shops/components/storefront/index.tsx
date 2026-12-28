import Container from '@/components/layout/container';
import SectionHeader from '@/components/layout/section-header';
import FlagTrigger from '@/features/flags/components/flag-trigger';
import { FollowButton } from '@/features/follows';
import ListingCard from '@/features/listings/components/listing-card';
import ListingGrid from '@/features/listings/components/listing-grid';
import { getCategoryLabel } from '@/features/listings/constants/category';
import type { ListingCategory, ListingWithPhotos } from '@/features/listings/types/listing';
import MessageButton from '@/features/messaging/components/message-button';
import ReviewsSection from '@/features/reviews/components/reviews-section';
import type { ReviewsPage } from '@/features/reviews/types/review';
import EditShopButton from '@/features/shops/components/edit-shop-button';
import ShopListingControls from '@/features/shops/components/shop-listing-controls';
import type { ShopOwnerProfile } from '@/features/shops/services/shop-server';
import type { Shop } from '@/features/shops/types/shop';
import type { ShopListingQuery } from '@/features/shops/utils/shop-listing-query';
import {
  describeInventory,
  getBuyingFacts,
  getCollections,
  getMosaicPhotos,
  getPopularListings,
  getShipsFrom,
  getStorefrontChecklist,
  getStorefrontFacts,
  MOSAIC_SIZE,
} from './derive';
import FollowerFigure from './follower-figure';
import ShareShopButton from './share-shop-button';
import StorefrontAbout from './storefront-about';
import StorefrontBrand from './storefront-brand';
import StorefrontBuying from './storefront-buying';
import StorefrontChecklist from './storefront-checklist';
import StorefrontClosing from './storefront-closing';
import StorefrontCollections from './storefront-collections';
import StorefrontNav, { type StorefrontNavSection } from './storefront-nav';
import StorefrontPopular from './storefront-popular';
import styles from './storefront.module.scss';

/** The ids the in-page nav, the collection tiles and the rating link point at. */
const SECTION = {
  shop: 'shop',
  listings: 'shop-listings',
  about: 'about',
  /** `ReviewsSection` renders this id itself. */
  reviews: 'reviews',
  buying: 'buying',
} as const;

interface StorefrontProps {
  shop: Shop;
  /** The owner's public member profile, for "Who Runs It". */
  owner: ShopOwnerProfile | null;
  /** Every active listing: the collections, the popular row and every count read these. */
  allListings: ListingWithPhotos[];
  /** `allListings` after the in-shop sort and category filter: what the grid shows. */
  listings: ListingWithPhotos[];
  query: ShopListingQuery;
  /** The categories this shop stocks, for the grid's chips. */
  stocked: string[];
  /** The first page of reviews, rendered on the server. */
  firstReviews: ReviewsPage;
  currentUserId: string | null;
}

/**
 * The public shop page as a storefront: a landing page for the seller's business, built from
 * what the shop already has (features/shops/CLAUDE.md, "Storefront").
 *
 * Top to bottom: the owner's checklist (owner only), the brand header and its facts, a sticky
 * in-page nav, then Shop (collections, the popular row, every listing), About, Reviews, Buying
 * from this shop and a closing call. A section renders only when its data exists, and the nav
 * lists only the sections that rendered, so there is never a link to nothing.
 *
 * On the page column like every route (1360px at most).
 */
export default function Storefront({
  shop,
  owner,
  allListings,
  listings,
  query,
  stocked,
  firstReviews,
  currentUserId,
}: StorefrontProps) {
  const isOwner = currentUserId !== null && currentUserId === shop.owner_id;
  const hasReviews = firstReviews.total > 0;

  const collections = getCollections(allListings);
  const popular = getPopularListings(allListings);
  const mosaic = shop.hero_banner_url ? [] : getMosaicPhotos(allListings);
  // The route's one preloaded image is the hero: the banner or the mosaic's lead photograph.
  // With neither (a shop with no banner and under three photographed listings) the first card is.
  const heroPreloads = Boolean(shop.hero_banner_url) || mosaic.length >= MOSAIC_SIZE;

  const sections: StorefrontNavSection[] = [
    { id: SECTION.shop, label: 'Shop' },
    { id: SECTION.about, label: 'About' },
    ...(hasReviews ? [{ id: SECTION.reviews, label: 'Reviews' }] : []),
    { id: SECTION.buying, label: 'Buying' },
  ];

  const share = <ShareShopButton shopName={shop.shop_name} slug={shop.slug} />;

  return (
    <Container className={styles.page}>
      {isOwner && (
        <StorefrontChecklist
          shopId={shop.id}
          shopName={shop.shop_name}
          items={getStorefrontChecklist(shop, allListings.length)}
        />
      )}

      <StorefrontBrand
        shopName={shop.shop_name}
        tagline={shop.tagline?.trim() || null}
        avatarUrl={shop.avatar_url}
        bannerUrl={shop.hero_banner_url}
        mosaic={mosaic}
        isVerified={shop.is_verified}
        shipsFrom={getShipsFrom(allListings)}
        facts={getStorefrontFacts(shop, allListings.length)}
        followers={<FollowerFigure shopId={shop.id} initialCount={shop.follower_count ?? 0} />}
        reviewsHref={hasReviews ? `#${SECTION.reviews}` : undefined}
        actions={
          isOwner ? (
            <>
              <EditShopButton shopId={shop.id} shopName={shop.shop_name} />
              {share}
            </>
          ) : (
            <>
              {/* The facts bar carries the labeled count, so the button shows none. */}
              <FollowButton
                targetType="shop"
                targetId={shop.id}
                targetName={shop.shop_name}
                size="sm"
                showCount={false}
              />
              <MessageButton
                participantId={shop.owner_id}
                participantName={shop.shop_name}
                shopId={shop.id}
              />
              {share}
            </>
          )
        }
      />

      <StorefrontNav sections={sections} shopName={shop.shop_name} />

      <div className={styles.sections}>
        <div id={SECTION.shop} className={styles.shop}>
          <StorefrontCollections
            collections={collections}
            slug={shop.slug}
            query={query}
            listingsId={SECTION.listings}
          />

          <StorefrontPopular listings={popular} />

          <section
            id={SECTION.listings}
            className={styles.anchor}
            aria-labelledby="shop-listings-heading"
          >
            <SectionHeader
              id="shop-listings-heading"
              title={collections.length > 0 || popular.length > 0 ? 'All Listings' : 'Listings'}
              size="md"
            />
            {allListings.length > 0 ? (
              <div className={styles.inventory}>
                <ShopListingControls
                  categories={stocked.map((value) => ({
                    value,
                    label: getCategoryLabel(value as ListingCategory),
                  }))}
                  query={query}
                  shown={listings.length}
                  total={allListings.length}
                />
                <div className={styles.grid}>
                  <ListingGrid wide>
                    {listings.map((listing, index) => (
                      <ListingCard
                        key={listing.id}
                        listing={listing}
                        layout="profileGrid"
                        preload={index === 0 && !heroPreloads}
                        hideSeller
                      />
                    ))}
                  </ListingGrid>
                </div>
              </div>
            ) : (
              <p className={styles.empty}>
                {isOwner
                  ? 'Nothing listed right now. Your next listing shows up here the moment it goes live.'
                  : `Nothing listed right now. Follow ${shop.shop_name} to hear when new gear goes up.`}
              </p>
            )}
          </section>
        </div>

        <StorefrontAbout
          id={SECTION.about}
          shopName={shop.shop_name}
          description={shop.description}
          summary={describeInventory(shop.shop_name, allListings)}
          identityTags={shop.identity_tags ?? []}
          owner={owner}
        />

        {hasReviews && (
          <ReviewsSection
            subjectType="shop"
            subjectId={shop.id}
            subjectName={shop.shop_name}
            average={shop.average_rating}
            count={shop.review_count ?? 0}
            initialPage={firstReviews}
            isOwn={isOwner}
            className={styles.anchor}
          />
        )}

        <StorefrontBuying
          id={SECTION.buying}
          shopName={shop.shop_name}
          facts={getBuyingFacts(allListings)}
        />

        {!isOwner && (
          <StorefrontClosing
            shopName={shop.shop_name}
            actions={
              <>
                {/* The count is in the facts bar; between the two buttons it read as a stray figure. */}
                <FollowButton
                  targetType="shop"
                  targetId={shop.id}
                  targetName={shop.shop_name}
                  size="sm"
                  showCount={false}
                />
                <MessageButton
                  participantId={shop.owner_id}
                  participantName={shop.shop_name}
                  shopId={shop.id}
                />
              </>
            }
          />
        )}

        <FlagTrigger
          currentUserId={currentUserId}
          isOwnEntity={isOwner}
          targetType="shop"
          targetId={shop.id}
        />
      </div>
    </Container>
  );
}
