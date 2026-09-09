import { notFound } from 'next/navigation';
import Container from '@/components/layout/container';
import Image from 'next/image';
import type { Metadata } from 'next';
import { getShopBySlugServer } from '@/features/shops/services/shop-server';
import { getListingsByShopServer } from '@/features/listings/services/listing-server';
import { createClient } from '@/libs/supabase/server';
import { isBlockedByServer } from '@/features/blocks';
import { FlagTrigger } from '@/features/flags';
import { FollowButton } from '@/features/follows';
import MessageButton from '@/features/messaging/components/message-button';
import ListingCard from '@/features/listings/components/listing-card';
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

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await getShopBySlugServer(slug);

  if (!shop) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const currentUserId = user?.id ?? null;

  const blocked = await isBlockedByServer(currentUserId, shop.owner_id);
  if (blocked) {
    notFound();
  }

  const isOwnShop = currentUserId === shop.owner_id;

  const listings = await getListingsByShopServer(shop.id);

  const shopSince = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(shop.created_at));

  const initials = shop.shop_name.charAt(0).toUpperCase();

  return (
    <Container className={styles.page}>
      {shop.hero_banner_url && (
        <div className={styles.heroBanner}>
          <Image
            src={shop.hero_banner_url}
            alt={`${shop.shop_name} banner`}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 1000px"
            style={{ objectFit: 'cover' }}
          />
        </div>
      )}

      <div className={styles.header}>
        <div className={styles.avatarContainer}>
          {shop.avatar_url ? (
            <Image
              src={shop.avatar_url}
              alt={`${shop.shop_name} logo`}
              fill
              sizes="120px"
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <div className={styles.avatarFallback} aria-hidden="true">
              {initials}
            </div>
          )}
        </div>
        <div className={styles.headerInfo}>
          <h1 className={styles.shopName}>{shop.shop_name}</h1>
          <p className={styles.handle}>@{shop.slug}</p>
          <p className={styles.shopSince}>On Nessi since {shopSince}</p>
          {shop.description && <p className={styles.description}>{shop.description}</p>}
          {!isOwnShop && (
            <div className={styles.profileActions}>
              {/* No `initialFollowerCount`: the stats row below already says "640 Followers", and
                  passing it here put a bare, unlabeled 640 between the Follow and Message buttons —
                  the same number twice, and meaningless the first time. */}
              <FollowButton
                targetType="shop"
                targetId={shop.id}
                targetName={shop.shop_name}
                size="sm"
              />
              <MessageButton participantId={shop.owner_id} participantName={shop.shop_name} />
            </div>
          )}
        </div>
      </div>

      <section className={styles.stats}>
        <div className={styles.statItem}>
          <span className={styles.statValue}>{shop.total_transactions ?? 0}</span>
          <span className={styles.statLabel}>Sales</span>
        </div>
        <div className={styles.statItem}>
          <span className={styles.statValue}>{shop.review_count ?? 0}</span>
          <span className={styles.statLabel}>Reviews</span>
        </div>
        <div className={styles.statItem}>
          <span className={styles.statValue}>{shop.follower_count ?? 0}</span>
          <span className={styles.statLabel}>Followers</span>
        </div>
      </section>

      <section className={styles.listings}>
        <h2 className={styles.sectionHeading}>Listings</h2>
        {listings.length > 0 ? (
          <div className={styles.listingGrid}>
            {listings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        ) : (
          <p className={styles.emptyState}>Nothing listed right now.</p>
        )}
      </section>

      <FlagTrigger
        currentUserId={currentUserId}
        isOwnEntity={isOwnShop}
        targetType="shop"
        targetId={shop.id}
      />
    </Container>
  );
}
