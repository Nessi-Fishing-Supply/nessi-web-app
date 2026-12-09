import { notFound } from 'next/navigation';
import { speciesLabel, techniqueLabel } from '@/features/members/types/onboarding';
import Container from '@/components/layout/container';
import IntentLink from '@/components/navigation/intent-link';
import { HiChevronRight } from 'react-icons/hi';
import type { Metadata } from 'next';
import { getMemberBySlugServer } from '@/features/members/services/member-server';
import { formatMemberName } from '@/features/members/utils/format-name';
import { getListingsByMemberServer } from '@/features/listings/services/listing-server';
import { createClient } from '@/libs/supabase/server';
import { isBlockedByServer } from '@/features/blocks';
import FlagTrigger from '@/features/flags/components/flag-trigger';
import { FollowButton, FollowerCountLabel } from '@/features/follows';
import MessageButton from '@/features/messaging/components/message-button';
import BlockMemberButton from '@/features/blocks/components/block-member-button';
import ListingCard from '@/features/listings/components/listing-card';
import ListingGrid from '@/features/listings/components/listing-grid';
import Avatar from '@/components/controls/avatar';
import RatingDisplay from '@/components/indicators/rating-display';
import ProfileHeader from '@/features/members/components/profile-header';
import { getShopsOwnedByMemberServer } from '@/features/shops/services/shop-server';
import ReviewsSection from '@/features/reviews/components/reviews-section';
import { getReviewsForSubjectServer } from '@/features/reviews/services/review-server';
import Pill from '@/components/indicators/pill';
import LocalDate, { ViewerTimeZoneProvider } from '@/components/indicators/local-date';
import { getViewerTimeZone } from '@/features/shared/services/viewer-time-zone';
import { loadMemberPage } from './load-member-page';
import styles from './member-profile.module.scss';
import { countLabel } from '@/features/shared/utils/format';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const member = await getMemberBySlugServer(slug);

  if (!member) {
    return { title: 'Member not found' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const blocked = await isBlockedByServer(user?.id ?? null, member.id);

  if (blocked) {
    return { title: 'Member not found' };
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

  const sales = member.total_transactions ?? 0;
  const followers = member.follower_count ?? 0;
  const facts = [
    ...(member.is_seller && sales > 0 ? [countLabel(sales, 'sale')] : []),
    <FollowerCountLabel
      key="followers"
      targetType="member"
      targetId={member.id}
      initialCount={followers}
    />,
    ...(member.home_state ? [`Based in ${member.home_state}`] : []),
    <LocalDate
      key="since"
      value={member.created_at}
      format="monthYear"
      style="long"
      prefix="Member since"
    />,
    ...(member.is_seller && member.response_time_hours != null
      ? [`Replies in about ${member.response_time_hours}h`]
      : []),
  ];

  // A member who sells through a shop is reviewed there: their personal profile has no reviews of
  // its own, and "New seller — no reviews yet" beside a shop with a full record would be false.
  // The shop card below carries the shop's rating instead.
  const sellsThroughShop = ownedShops.length > 0 && (member.review_count ?? 0) === 0;
  const showMemberRating = member.is_seller && !sellsThroughShop;

  const hasPreferences =
    (member.primary_species && member.primary_species.length > 0) ||
    (member.primary_technique && member.primary_technique.length > 0);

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
          rating={
            showMemberRating
              ? { average: member.average_rating, count: member.review_count ?? 0 }
              : null
          }
          facts={facts}
          actions={
            !isOwnProfile && (
              <>
                {/* The header's facts line carries the labeled count, so the button shows none. */}
                <FollowButton
                  targetType="member"
                  targetId={member.id}
                  targetName={memberName}
                  size="sm"
                  showCount={false}
                />
                <MessageButton participantId={member.id} participantName={memberName} />
                <BlockMemberButton memberId={member.id} name={memberName} />
              </>
            )
          }
        >
          {member.bio && <p className={styles.bio}>{member.bio}</p>}
        </ProfileHeader>

        {ownedShops.length > 0 && (
          <section className={styles.shops} aria-labelledby="member-shops-heading">
            <h2 id="member-shops-heading" className={styles.sectionHeading}>
              {ownedShops.length === 1 ? 'Their shop' : 'Their shops'}
            </h2>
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
                          {isOwnProfile ? 'Your shop' : `Run by ${member.first_name}`}
                        </span>
                      )}
                      <span className={styles.shopMeta}>Visit shop</span>
                    </span>
                    <HiChevronRight className={styles.shopChevron} aria-hidden="true" />
                  </IntentLink>
                </li>
              ))}
            </ul>
          </section>
        )}

        {hasPreferences && (
          <section className={styles.preferences} aria-labelledby="member-preferences-heading">
            <h2 id="member-preferences-heading" className={styles.sectionHeading}>
              Fishing preferences
            </h2>
            <div className={styles.pills}>
              {member.primary_species?.map((s) => (
                <Pill key={s} color="primary">
                  {speciesLabel(s)}
                </Pill>
              ))}
              {member.primary_technique?.map((t) => (
                <Pill key={t} color="secondary">
                  {techniqueLabel(t)}
                </Pill>
              ))}
            </div>
          </section>
        )}

        {member.is_seller && (
          <section className={styles.listings} aria-labelledby="member-listings-heading">
            <h2 id="member-listings-heading" className={styles.sectionHeading}>
              Listings
            </h2>
            {listings.length > 0 ? (
              <ListingGrid>
                {listings.map((listing, index) => (
                  <ListingCard key={listing.id} listing={listing} preload={index === 0} />
                ))}
              </ListingGrid>
            ) : (
              <p className={styles.emptyState}>
                {ownedShops.length > 0
                  ? `${member.first_name} sells through ${ownedShops[0].shop_name} — the gear is in the shop.`
                  : 'Nothing listed right now.'}
              </p>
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

        <FlagTrigger
          currentUserId={currentUserId}
          isOwnEntity={isOwnProfile}
          targetType="member"
          targetId={member.id}
        />
      </Container>
    </ViewerTimeZoneProvider>
  );
}
