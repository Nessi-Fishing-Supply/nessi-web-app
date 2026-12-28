'use client';

import { useRef, useState, type TouchEvent } from 'react';
import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { coverFocus, photoFocus } from '@/features/listings/utils/photo-focus';
import IntentLink from '@/components/navigation/intent-link';
import {
  HiOutlineCamera,
  HiOutlineDotsVertical,
  HiOutlinePencil,
  HiOutlineTrash,
} from 'react-icons/hi';

import Button from '@/components/controls/button';
import Pill from '@/components/indicators/pill';
import { LISTING_STATUS_LABELS, LISTING_STATUS_COLORS } from '@/features/listings/constants/status';
import {
  draftProgress,
  formatHoldTime,
  isOnHold,
  joinGaps,
} from '@/features/listings/utils/seller-listings';
import { formatPrice, countLabel } from '@/features/shared/utils/format';
import type { ListingStatus, SellerListing } from '@/features/listings/types/listing';

import MetaLine from '@/components/indicators/meta-line';
import styles from './listing-row.module.scss';

interface ListingRowProps {
  listing: SellerListing;
  /** Receives the ⋮ button too, so a desktop menu can hang from it. */
  onActionsClick?: (listing: SellerListing, anchor: HTMLElement | null) => void;
  onPriceClick?: (listing: SellerListing) => void;
  /** A line about why this row wants its seller ("No watchers after 34 days"). */
  note?: string | null;
  /**
   * Optional. Wires the swipe panel's Delete straight to the caller's delete flow. Without it
   * Delete opens the overflow menu, which owns the destructive confirm — a swipe must never
   * destroy anything on its own.
   */
  onDeleteClick?: (listing: SellerListing) => void;
}

/**
 * Width of the revealed swipe panel: two 64px actions. Kept in JS because the drag is driven by
 * an inline transform, so there is a single source of truth; the SCSS sizes each action from
 * `--spacing-1000` (64px) to match.
 */
const SWIPE_REVEAL_PX = 128;

/** How far the row must travel before releasing snaps it open rather than shut. */
const SWIPE_THRESHOLD_PX = 48;

function daysSince(dateStr: string): number {
  const diff = Date.now() - new Date(dateStr).getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

function formatAge(days: number, verb = 'Listed'): string {
  if (days === 0) return `${verb} today`;
  return `${verb} ${days}d ago`;
}

function formatCount(count: number, singular: string, plural: string): string {
  return countLabel(count, singular, plural);
}

export default function ListingRow({
  listing,
  onActionsClick,
  onPriceClick,
  onDeleteClick,
  note,
}: ListingRowProps) {
  const onHold = isOnHold(listing);
  // A `reserved` row whose hold has lapsed is on sale again: it reads, and acts, as Active.
  const status: ListingStatus =
    listing.status === 'reserved' && !onHold ? 'active' : (listing.status as ListingStatus);
  const thumbnail = listingThumbnail(
    listing.listing_photos?.[0]?.image_url ?? listing.cover_photo_url,
    listing.listing_photos?.[0]?.thumbnail_url,
  );
  const focus = listing.listing_photos?.[0]
    ? photoFocus(listing.listing_photos[0])
    : coverFocus(listing);
  const daysListed = daysSince(listing.published_at ?? listing.created_at);
  const isDraft = status === 'draft';
  const isSold = status === 'sold';
  const isActive = status === 'active';
  const hasDetailPage = isActive || onHold || isSold;
  const draft = isDraft ? draftProgress(listing) : null;
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const detailHref = `/listing/${listing.id}`;
  const editHref = isDraft
    ? `/dashboard/listings/new?draftId=${listing.id}`
    : `/dashboard/listings/${listing.id}/edit`;

  const isPriceEditable = Boolean(isActive && onPriceClick);
  const price = formatPrice(listing.price_cents);

  const [isSwipeOpen, setIsSwipeOpen] = useState(false);
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const startOffsetRef = useRef(0);

  const translateX = dragOffset ?? (isSwipeOpen ? -SWIPE_REVEAL_PX : 0);
  const hasSwipeActions = Boolean(onActionsClick || onDeleteClick);

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    if (!hasSwipeActions) return;
    const touch = event.touches[0];
    if (!touch) return;
    isDraggingRef.current = true;
    startXRef.current = touch.clientX;
    startOffsetRef.current = isSwipeOpen ? -SWIPE_REVEAL_PX : 0;
    setDragOffset(startOffsetRef.current);
  }

  function handleTouchMove(event: TouchEvent<HTMLDivElement>) {
    if (!isDraggingRef.current) return;
    const touch = event.touches[0];
    if (!touch) return;
    const delta = touch.clientX - startXRef.current;
    const next = Math.min(0, Math.max(-SWIPE_REVEAL_PX, startOffsetRef.current + delta));
    setDragOffset(next);
  }

  function handleTouchEnd() {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    const settled = dragOffset ?? 0;
    setIsSwipeOpen(settled <= -SWIPE_THRESHOLD_PX);
    setDragOffset(null);
  }

  function closeSwipe() {
    setIsSwipeOpen(false);
  }

  const thumbnailContent = thumbnail ? (
    <Photo
      {...thumbnail}
      focus={focus}
      alt={listing.title}
      fill
      sizes="52px"
      style={{ objectFit: 'cover' }}
    />
  ) : (
    <span className={styles.thumbnailEmpty} aria-hidden="true">
      <HiOutlineCamera />
    </span>
  );

  return (
    <div className={`${styles.row}${isSold ? ` ${styles.sold}` : ''}`}>
      {hasSwipeActions && (
        // Hidden outright while the row is shut, so no sliver of it shows at the row's rounded
        // corners or through a dimmed row; it appears the moment a drag starts.
        <div
          className={styles.swipeActions}
          inert={!isSwipeOpen}
          data-revealed={translateX < 0 ? 'true' : undefined}
        >
          <IntentLink href={editHref} className={styles.swipeEdit} onClick={closeSwipe}>
            <HiOutlinePencil aria-hidden="true" />
            Edit
          </IntentLink>
          <button
            type="button"
            data-swipe-action="delete"
            className={styles.swipeDelete}
            onClick={() => {
              closeSwipe();
              if (onDeleteClick) {
                onDeleteClick(listing);
              } else {
                onActionsClick?.(listing, null);
              }
            }}
          >
            <HiOutlineTrash aria-hidden="true" />
            Delete
          </button>
        </div>
      )}

      <div
        className={`${styles.surface}${dragOffset === null ? '' : ` ${styles.dragging}`}`}
        style={{ transform: `translateX(${translateX}px)` }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        {hasDetailPage ? (
          // The title beside it links to the same page, so this one is redundant to a screen
          // reader and is taken out of both the tab order and the accessibility tree.
          <IntentLink
            href={detailHref}
            className={styles.thumbnail}
            tabIndex={-1}
            aria-hidden="true"
          >
            {thumbnailContent}
          </IntentLink>
        ) : (
          <span className={styles.thumbnail}>{thumbnailContent}</span>
        )}

        <div className={styles.info}>
          {hasDetailPage ? (
            <IntentLink href={detailHref} className={styles.title}>
              {listing.title}
            </IntentLink>
          ) : (
            <p className={styles.title}>{listing.title}</p>
          )}
          {draft ? (
            // A draft has no price, views or age on sale yet: it has what it still needs.
            <MetaLine
              className={styles.metrics}
              parts={[
                draft.isComplete ? 'Ready to publish' : `Needs ${joinGaps(draft.missing)}`,
                formatAge(daysSince(listing.updated_at ?? listing.created_at), 'Saved'),
              ]}
            />
          ) : onHold && listing.hold_until ? (
            <p className={styles.holdLine}>
              A buyer is checking out. Held until {formatHoldTime(listing.hold_until)}.
            </p>
          ) : (
            <MetaLine
              className={styles.metrics}
              parts={[
                formatCount(listing.view_count, 'view', 'views'),
                countLabel(listing.watcher_count ?? 0, 'watching', 'watching'),
                formatAge(daysListed),
              ]}
            />
          )}
          {note && <p className={styles.note}>{note}</p>}
        </div>

        <div className={styles.trailing}>
          {isDraft ? (
            <IntentLink href={editHref} className={styles.resume}>
              Resume
              <span className="sr-only"> {listing.title}</span>
            </IntentLink>
          ) : isPriceEditable ? (
            <button
              type="button"
              className={`${styles.price} ${styles.priceEditable}`}
              onClick={() => onPriceClick?.(listing)}
              aria-label={`Edit price of ${listing.title}, now ${price}`}
            >
              {price}
              <HiOutlinePencil className={styles.priceIcon} aria-hidden="true" />
            </button>
          ) : (
            <span className={styles.price}>{price}</span>
          )}
          <Pill color={LISTING_STATUS_COLORS[status]} className={isSold ? styles.soldPill : ''}>
            {LISTING_STATUS_LABELS[status]}
          </Pill>
        </div>

        {onActionsClick && (
          <Button
            ref={menuButtonRef}
            iconOnly
            variant="quiet"
            className={styles.menuButton}
            onClick={() => {
              closeSwipe();
              onActionsClick(listing, menuButtonRef.current);
            }}
            ariaLabel={`Actions for ${listing.title}`}
            aria-haspopup="dialog"
            icon={<HiOutlineDotsVertical aria-hidden="true" />}
          />
        )}
      </div>
    </div>
  );
}
