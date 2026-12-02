import { notFound } from 'next/navigation';
import Container from '@/components/layout/container';
import Image from 'next/image';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getShopBySlugServer, getShopOwnerServer } from '@/features/shops/services/shop-server';
import { getListingsByShopServer } from '@/features/listings/services/listing-server';
import { createClient } from '@/libs/supabase/server';
import { isBlockedByServer } from '@/features/blocks';
import { FlagTrigger } from '@/features/flags';
import { FollowButton, FollowerCountLabel } from '@/features/follows';
import MessageButton from '@/features/messaging/components/message-button';
import ListingCard from '@/features/listings/components/listing-card';
import ListingGrid from '@/features/listings/components/listing-grid';
import { getCategoryLabel } from '@/features/listings/constants/category';
import type { ListingCategory } from '@/features/listings/types/listing';
import ProfileHeader from '@/features/members/components/profile-header';
import { formatMemberName } from '@/features/members/utils/format-name';
import ShopListingControls from '@/features/shops/components/shop-listing-controls';
import EditShopButton from '@/features/shops/components/edit-shop-button';
import {
  applyShopListingQuery,
  getStockedCategories,
  parseShopListingQuery,
} from '@/features/shops/utils/shop-listing-query';
import ReviewsSection from '@/features/reviews/components/reviews-section';
import { getReviewsForSubjectServer } from '@/features/reviews/services/review-server';
import { loadShopPage } from './load-shop-page';
import styles from './shop-page.module.scss';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const shop = await getShopBySlugServer(slug);

  if (!shop) {
    return { title: 'Shop not found' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const blocked = await isBlockedByServer(user?.id ?? null, shop.owner_id);

  if (blocked) {
    return { title: 'Shop not found' };
  }

  const description = shop.description
    ? shop.description
    : `${shop.shop_name} on Nessi — browse fishing gear and tackle.`;

  return {
    title: shop.shop_name,
    description,
    openGraph: {
      title: shop.shop_name,
      description,
      ...((shop.hero_banner_url || shop.avatar_url) && {
        images: [{ url: shop.hero_banner_url ?? shop.avatar_url! }],
      }),
    },
  };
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

  const isOwnShop = currentUserId === shop.owner_id;

  const [allListings, owner, firstReviews, rawQuery] = await Promise.all([
    getListingsByShopServer(shop.id),
    getShopOwnerServer(shop.owner_id),
    getReviewsForSubjectServer('shop', shop.id),
    searchParams,
  ]);

  // In-shop sort and category chips (M6). The chips are built from what this shop actually
  // stocks, so there is never a chip that empties the grid.
  const stocked = getStockedCategories(allListings);
  const query = parseShopListingQuery(rawQuery, stocked);
  const listings = applyShopListingQuery(allListings, query);

  const shopSince = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(shop.created_at));

  const sales = shop.total_transactions ?? 0;
  const followers = shop.follower_count ?? 0;
  const facts = [
    ...(sales > 0 ? [`${sales.toLocaleString('en-US')} ${sales === 1 ? 'sale' : 'sales'}`] : []),
    <FollowerCountLabel
      key="followers"
      targetType="shop"
      targetId={shop.id}
      initialCount={followers}
    />,
    `On Nessi since ${shopSince}`,
  ];

  const ownerName =
    owner?.first_name && owner.last_name
      ? formatMemberName(owner.first_name, owner.last_name)
      : (owner?.first_name ?? null);

  return (
    <Container className={styles.page}>
      {shop.hero_banner_url && (
        <div className={styles.heroBanner}>
          <Image
            src={shop.hero_banner_url}
            alt={`${shop.shop_name} banner`}
            fill
            priority
            sizes="(max-width: 1280px) 100vw, 1280px"
            style={{ objectFit: 'cover' }}
          />
        </div>
      )}

      <ProfileHeader
        name={shop.shop_name}
        handle={shop.slug}
        avatarUrl={shop.avatar_url}
        avatarAlt={`${shop.shop_name} logo`}
        initials={shop.shop_name.charAt(0).toUpperCase()}
        isShop
        rating={{ average: shop.average_rating, count: shop.review_count ?? 0 }}
        facts={facts}
        actions={
          isOwnShop ? (
            <EditShopButton shopId={shop.id} shopName={shop.shop_name} />
          ) : (
            <>
              {/* The header's facts line carries the labeled count, so the button shows none. */}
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
          )
        }
      >
        {owner && ownerName && (
          <p className={styles.owner}>
            Run by{' '}
            <Link href={`/member/${owner.slug}`} className={styles.ownerLink}>
              {ownerName}
            </Link>
          </p>
        )}
        {shop.description && <p className={styles.description}>{shop.description}</p>}
      </ProfileHeader>

      <section className={styles.listings} aria-labelledby="shop-listings-heading">
        <h2 id="shop-listings-heading" className={styles.sectionHeading}>
          Listings
        </h2>
        {allListings.length > 0 ? (
          <>
            <ShopListingControls
              categories={stocked.map((value) => ({
                value,
                label: getCategoryLabel(value as ListingCategory),
              }))}
              query={query}
              shown={listings.length}
              total={allListings.length}
            />
            <ListingGrid>
              {listings.map((listing, index) => (
                <ListingCard key={listing.id} listing={listing} priority={index < 2} />
              ))}
            </ListingGrid>
          </>
        ) : (
          <p className={styles.emptyState}>
            {isOwnShop
              ? 'Nothing listed right now. Your next listing shows up here the moment it goes live.'
              : `Nothing listed right now. Follow ${shop.shop_name} to hear when new gear goes up.`}
          </p>
        )}
      </section>

      <ReviewsSection
        subjectType="shop"
        subjectId={shop.id}
        subjectName={shop.shop_name}
        average={shop.average_rating}
        count={shop.review_count ?? 0}
        initialPage={firstReviews}
        isOwn={isOwnShop}
      />

      <FlagTrigger
        currentUserId={currentUserId}
        isOwnEntity={isOwnShop}
        targetType="shop"
        targetId={shop.id}
      />
    </Container>
  );
}
