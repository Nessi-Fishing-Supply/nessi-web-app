import { notFound } from 'next/navigation';
import { speciesLabel, techniqueLabel } from '@/features/members/types/onboarding';
import Container from '@/components/layout/container';
import EmptyState from '@/components/layout/empty-state';
import Button from '@/components/controls/button';
import IntentLink from '@/components/navigation/intent-link';
import { HiChevronRight, HiOutlinePencil } from 'react-icons/hi';
import type { Metadata } from 'next';
import { getMemberBySlugServer } from '@/features/members/services/member-server';
import { formatMemberName } from '@/features/members/utils/format-name';
import { getListingsByMemberServer } from '@/features/listings/services/listing-server';
import { createClient } from '@/libs/supabase/server';
import { isBlockedByServer } from '@/features/blocks';
import FlagTrigger from '@/features/flags/components/flag-trigger';
import { FollowButton } from '@/features/follows';
import MessageButton from '@/features/messaging/components/message-button';
import BlockMemberButton from '@/features/blocks/components/block-member-button';
import ListingCard from '@/features/listings/components/listing-card';
import ListingGrid from '@/features/listings/components/listing-grid';
import Avatar from '@/components/controls/avatar';
import RatingDisplay from '@/components/indicators/rating-display';
import ProfileHeader from '@/features/members/components/profile-header';
import FollowerFigure from '@/features/members/components/profile-header/follower-figure';
import { getMemberFacts, getMemberMeta } from '@/features/members/utils/member-facts';
import { getShopsOwnedByMemberServer } from '@/features/shops/services/shop-server';
import ReviewsSection from '@/features/reviews/components/reviews-section';
import { getReviewsForSubjectServer } from '@/features/reviews/services/review-server';
import { ViewerTimeZoneProvider } from '@/components/indicators/local-date';
import { getViewerTimeZone } from '@/features/shared/services/viewer-time-zone';
import { loadMemberPage } from './load-member-page';
import styles from './member-profile.module.scss';
import { formatCount } from '@/features/shared/utils/format';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const member = await getMemberBySlugServer(slug);

  if (!member) {
    return { title: 'Member Not Found' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const blocked = await isBlockedByServer(user?.id ?? null, member.id);

  if (blocked) {
    return { title: 'Member Not Found' };
  }

  const memberName = formatMemberName(member.first_name, member.last_name);
  const description = member.bio
    ? member.bio
    : `${memberName} is a member of Nessi, the fishing gear marketplace.`;

  return {
    title: memberName,
    description,
    openGraph: {
      title: memberName,
      description,
      ...(member.avatar_url && { images: [{ url: member.avatar_url }] }),
    },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // The layout has already 404'd a missing member; this is the same cached lookup.
  const loaded = await loadMemberPage(slug);
  if (!loaded) notFound();
  const { member, currentUserId } = loaded;

  const isOwnProfile = currentUserId === member.id;
  const memberName = formatMemberName(member.first_name, member.last_name);

  const [listings, ownedShops, firstReviews] = await Promise.all([
    member.is_seller ? getListingsByMemberServer(member.id) : Promise.resolve([]),
    getShopsOwnedByMemberServer(member.id),
    member.is_seller
      ? getReviewsForSubjectServer('member', member.id)
      : Promise.resolve({ reviews: [], total: 0, nextOffset: null }),
  ]);

  // A member who sells through a shop is reviewed there: their personal profile has no reviews of
  // its own, and "New seller — no reviews yet" beside a shop with a full record would be false.
  // The shop card below carries the shop's rating instead.
  const sellsThroughShop = ownedShops.length > 0 && (member.review_count ?? 0) === 0;
  const showMemberRating = member.is_seller && !sellsThroughShop;
  const hasReviews = showMemberRating && (member.review_count ?? 0) > 0;

  // Nothing of their own listed and a shop to send people to: the shop card says so, and an
  // empty "Listings" section under it would say it twice.
  const gearIsInShop = ownedShops.length > 0 && listings.length === 0;

  const viewerTimeZone = await getViewerTimeZone();

  return (
    // Dates paint in the viewer's own zone on the server, so hydration never changes them.
    <ViewerTimeZoneProvider zone={viewerTimeZone}>
      <Container className={styles.page}>
        <ProfileHeader
          name={memberName}
          handle={member.slug}
          avatarUrl={member.avatar_url}
          avatarAlt={`${memberName}'s avatar`}
          lead={member.bio?.trim() || null}
          meta={getMemberMeta(member)}
          interests={[
            {
              label: 'Fishes For',
              tone: 'primary',
              items: (member.primary_species ?? []).map(speciesLabel),
            },
            {
              label: 'Fishing Style',
              tone: 'secondary',
              items: (member.primary_technique ?? []).map(techniqueLabel),
            },
          ]}
          facts={getMemberFacts(member, listings.length, showMemberRating)}
          followers={
            <FollowerFigure memberId={member.id} initialCount={member.follower_count ?? 0} />
          }
          reviewsHref={hasReviews ? '#reviews' : undefined}
          actions={
            isOwnProfile ? (
              <Button
                href="/dashboard/account"
                variant="ghost"
                size="sm"
                icon={<HiOutlinePencil aria-hidden="true" />}
                iconPosition="left"
              >
                Edit Profile
              </Button>
            ) : (
              <>
                {/* The facts row carries the labeled count, so the button shows none. */}
                <FollowButton
                  targetType="member"
                  targetId={member.id}
                  targetName={memberName}
                  size="sm"
                  showCount={false}
                />
                <MessageButton participantId={member.id} participantName={memberName} />
              </>
            )
          }
        />

        {ownedShops.length > 0 && (
          <section className={styles.section} aria-labelledby="member-shops-heading">
            <div className={styles.sectionHead}>
              <h2 id="member-shops-heading" className={styles.sectionHeading}>
                {isOwnProfile
                  ? ownedShops.length === 1
                    ? 'Your Shop'
                    : 'Your Shops'
                  : ownedShops.length === 1
                    ? 'Their Shop'
                    : 'Their Shops'}
              </h2>
              {gearIsInShop && (
                <p className={styles.sectionNote}>
                  {isOwnProfile
                    ? `You sell through ${ownedShops[0].shop_name}. Your gear is in the shop.`
                    : `${member.first_name} sells through ${ownedShops[0].shop_name}. The gear is in the shop.`}
                </p>
              )}
            </div>
            <ul className={styles.shopList}>
              {ownedShops.map((shop) => (
                <li key={shop.id}>
                  <IntentLink href={`/shop/${shop.slug}`} className={styles.shopCard}>
                    <Avatar
                      size="lg"
                      name={shop.shop_name}
                      imageUrl={shop.avatar_url ?? undefined}
                      isShop
                      decorative
                    />
                    <span className={styles.shopText}>
                      <span className={styles.shopName}>{shop.shop_name}</span>
                      {shop.review_count > 0 && shop.average_rating != null ? (
                        <RatingDisplay
                          average={shop.average_rating}
                          count={shop.review_count}
                          size="sm"
                        />
                      ) : (
                        <span className={styles.shopMeta}>
                          {isOwnProfile ? 'Run by you' : `Run by ${member.first_name}`}
                        </span>
                      )}
                    </span>
                    <span className={styles.shopVisit}>
                      <span className={styles.shopVisitLabel}>Visit Shop</span>
                      <HiChevronRight aria-hidden="true" />
                    </span>
                  </IntentLink>
                </li>
              ))}
            </ul>
          </section>
        )}

        {member.is_seller && !gearIsInShop && (
          <section className={styles.section} aria-labelledby="member-listings-heading">
            <h2 id="member-listings-heading" className={styles.sectionHeading}>
              Listings
              {listings.length > 0 && (
                <span className={styles.sectionCount}> ({formatCount(listings.length)})</span>
              )}
            </h2>
            {listings.length > 0 ? (
              <div className={styles.grid}>
                <ListingGrid wide>
                  {listings.map((listing, index) => (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                      layout="profileGrid"
                      preload={index === 0}
                      hideSeller
                    />
                  ))}
                </ListingGrid>
              </div>
            ) : (
              <EmptyState
                compact
                headingLevel={3}
                className={styles.empty}
                message="Nothing Listed Right Now"
                description={
                  isOwnProfile
                    ? 'Your next listing shows up here the moment it goes live.'
                    : `Follow ${member.first_name} to hear when new gear goes up.`
                }
                {...(isOwnProfile ? { ctaLabel: 'List an Item', ctaHref: '/sell' } : {})}
              />
            )}
          </section>
        )}

        {showMemberRating && (
          <ReviewsSection
            subjectType="member"
            subjectId={member.id}
            subjectName={member.first_name}
            average={member.average_rating}
            count={member.review_count ?? 0}
            initialPage={firstReviews}
            isOwn={isOwnProfile}
          />
        )}

        {/* Reporting and blocking are rare and never the point of the page: one quiet row at its
            foot, not a red button beside Follow. Both render nothing for a guest and on your own
            profile, and the row is hidden while it is empty. */}
        {!isOwnProfile && (
          <div className={styles.foot}>
            <FlagTrigger
              currentUserId={currentUserId}
              isOwnEntity={isOwnProfile}
              targetType="member"
              targetId={member.id}
            />
            <BlockMemberButton memberId={member.id} name={memberName} />
          </div>
        )}
      </Container>
    </ViewerTimeZoneProvider>
  );
}
