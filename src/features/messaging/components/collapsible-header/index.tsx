'use client';

import BlockMemberButton from '@/features/blocks/components/block-member-button';
import { useEffect, useState } from 'react';
import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import Link from 'next/link';
import Avatar from '@/components/controls/avatar';
import Pill from '@/components/indicators/pill';
import TypeBadge from '@/features/messaging/components/type-badge';
import { isOnline } from '@/features/messaging/hooks/use-online-status';
import OfferBubble from '@/features/messaging/components/offer-bubble';
import type { ThreadWithParticipants } from '@/features/messaging/types/thread';
import type { OfferWithDetails, OfferStatus } from '@/features/messaging/types/offer';
import styles from './collapsible-header.module.scss';
import { formatPrice } from '@/features/shared/utils/format';
import { memberDisplayName, FORMER_MEMBER } from '@/features/members/utils/format-name';

const OFFER_STATUS_PILL_COLOR: Record<OfferStatus, 'warning' | 'success' | 'error' | 'default'> = {
  pending: 'warning',
  accepted: 'success',
  declined: 'error',
  countered: 'warning',
  expired: 'default',
};

function getCountdown(expiresAt: string): string {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return `Expires in ${hours}h ${minutes}m`;
  return `Expires in ${minutes}m`;
}

interface CollapsibleHeaderProps {
  thread: ThreadWithParticipants;
  currentUserId: string;
  offer?: OfferWithDetails | null;
  onAcceptOffer?: () => void;
  onCounterOffer?: () => void;
  onDeclineOffer?: () => void;
  isOfferPending?: boolean;
  isCollapsed: boolean;
  onToggle: () => void;
}

export default function CollapsibleHeader({
  thread,
  currentUserId,
  offer,
  onAcceptOffer,
  onCounterOffer,
  onDeclineOffer,
  isOfferPending = false,
  isCollapsed,
  onToggle,
}: CollapsibleHeaderProps) {
  const otherParticipant = thread.participants.find((p) => p.member.id !== currentUserId);
  const otherName = memberDisplayName(otherParticipant?.member);
  const otherAvatarUrl = otherParticipant?.member.avatar_url ?? undefined;
  const otherSlug = otherParticipant?.member.slug ?? null;
  const otherIsOnline = isOnline(otherParticipant?.member.last_seen_at ?? null);

  const isSeller =
    otherParticipant?.role === 'buyer' ||
    thread.participants.find((p) => p.member.id === currentUserId)?.role === 'seller';

  // Tick counter forces re-render every 60s to update countdown display
  const [, setTick] = useState(0);

  useEffect(() => {
    if (offer?.status !== 'pending') return;
    const interval = setInterval(() => {
      setTick((t) => t + 1);
    }, 60_000);
    return () => clearInterval(interval);
  }, [offer?.status]);

  const countdown = offer?.status === 'pending' ? getCountdown(offer.expires_at) : '';

  return (
    // No aria-expanded on <header>: it means nothing there. The button carries it, and its name is
    // its visible text plus what it opens, so a voice user can say what they see (A-M14, 2.5.3).
    <header className={styles.header}>
      <button
        type="button"
        className={`${styles.toggle} ${isCollapsed ? styles.collapsed : styles.expanded}`}
        onClick={onToggle}
        aria-expanded={!isCollapsed}
      >
        <div className={styles.toggleInner}>
          <TypeBadge type={thread.type} />
          {offer && (
            <Pill color={OFFER_STATUS_PILL_COLOR[offer.status]}>
              {offer.status.charAt(0).toUpperCase() + offer.status.slice(1)}
            </Pill>
          )}
          <span className={styles.toggleName}>
            {otherParticipant?.member.first_name || FORMER_MEMBER}
          </span>
          <span className="sr-only">, thread details</span>
        </div>
        {/* One glyph that rotates, not two that swap. `.chevron` has always carried
            `transition: transform`, and nothing ever changed its transform — the animation the
            stylesheet was written for could not fire. */}
        <span className={styles.chevron} aria-hidden="true">
          ▾
        </span>
      </button>

      <div
        className={`${styles.content} ${isCollapsed ? styles.contentCollapsed : ''}`}
        aria-hidden={isCollapsed}
      >
        {thread.type === 'inquiry' && (
          <div className={styles.section}>
            <div className={styles.participantRow}>
              <Avatar
                size="md"
                name={otherName}
                imageUrl={otherAvatarUrl}
                isOnline={otherIsOnline}
              />
              <div className={styles.participantInfo}>
                {otherSlug ? (
                  <Link href={`/member/${otherSlug}`} className={styles.participantName}>
                    {otherName}
                  </Link>
                ) : (
                  <span className={styles.participantName}>{otherName}</span>
                )}
              </div>
            </div>
            {thread.listing && (
              <Link
                href={`/listing/${thread.listing.id}`}
                className={styles.listingCard}
                aria-label={`View listing: ${thread.listing.title}`}
              >
                {thread.listing.image_url && (
                  <div className={styles.listingThumb}>
                    <Photo
                      {...listingThumbnail(thread.listing.image_url)!}
                      focus={thread.listing.image_focus}
                      alt={thread.listing.title}
                      fill
                      sizes="48px"
                      style={{ objectFit: 'cover' }}
                    />
                  </div>
                )}
                <div className={styles.listingMeta}>
                  <span className={styles.listingTitle}>{thread.listing.title}</span>
                  <span className={styles.listingPrice}>
                    {formatPrice(thread.listing.price_cents)}
                  </span>
                </div>
              </Link>
            )}
            {!thread.listing && thread.listing_id && (
              <p className={styles.listingRef}>
                About:{' '}
                <Link href={`/listing/${thread.listing_id}`} className={styles.listingLink}>
                  View Listing
                </Link>
              </p>
            )}
          </div>
        )}

        {thread.type === 'offer' && offer && (
          <div className={styles.section}>
            <OfferBubble
              amount={offer.amount_cents}
              originalPrice={offer.listing?.price_cents ?? offer.amount_cents}
              expiresAt={new Date(offer.expires_at)}
              status={offer.status}
              onAccept={isSeller && offer.status === 'pending' ? onAcceptOffer : undefined}
              onCounter={isSeller && offer.status === 'pending' ? onCounterOffer : undefined}
              onDecline={isSeller && offer.status === 'pending' ? onDeclineOffer : undefined}
              isPending={isOfferPending}
              className={styles.offerBubble}
            />
            {offer.status === 'pending' && countdown && (
              <p className={styles.countdown}>{countdown}</p>
            )}
          </div>
        )}

        {thread.type === 'direct' && (
          <div className={styles.section}>
            <div className={styles.participantRow}>
              <Avatar
                size="md"
                name={otherName}
                imageUrl={otherAvatarUrl}
                isOnline={otherIsOnline}
              />
              <div className={styles.participantInfo}>
                {otherSlug ? (
                  <Link href={`/member/${otherSlug}`} className={styles.participantName}>
                    {otherName}
                  </Link>
                ) : (
                  <span className={styles.participantName}>{otherName}</span>
                )}
              </div>
            </div>
          </div>
        )}

        {thread.type === 'custom_request' && (
          <div className={styles.section}>
            <div className={styles.participantRow}>
              <Avatar
                size="md"
                name={otherName}
                imageUrl={otherAvatarUrl}
                isOnline={otherIsOnline}
              />
              <div className={styles.participantInfo}>
                {otherSlug ? (
                  <Link href={`/member/${otherSlug}`} className={styles.participantName}>
                    {otherName}
                  </Link>
                ) : (
                  <span className={styles.participantName}>{otherName}</span>
                )}
              </div>
            </div>
            <p className={styles.customRequestNote}>Custom Gear Request</p>
          </div>
        )}

        {otherParticipant && (
          <div className={styles.section}>
            <BlockMemberButton
              memberId={otherParticipant.member.id}
              name={otherParticipant.member.first_name}
            />
          </div>
        )}
      </div>
    </header>
  );
}
