'use client';

import { useRef, useState, type TouchEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  HiOutlineCamera,
  HiOutlineDotsVertical,
  HiOutlinePencil,
  HiOutlineTrash,
} from 'react-icons/hi';

import Pill from '@/components/indicators/pill';
import { LISTING_STATUS_LABELS, LISTING_STATUS_COLORS } from '@/features/listings/constants/status';
import { formatPrice } from '@/features/shared/utils/format';
import type { ListingWithPhotos, ListingStatus } from '@/features/listings/types/listing';

import styles from './listing-row.module.scss';

interface ListingRowProps {
  listing: ListingWithPhotos;
  onActionsClick?: (listing: ListingWithPhotos) => void;
  onPriceClick?: (listing: ListingWithPhotos) => void;
  /**
   * Optional. Wires the swipe panel's Delete straight to the caller's delete flow. Without it
   * Delete opens the overflow menu, which owns the destructive confirm — a swipe must never
   * destroy anything on its own.
   */
  onDeleteClick?: (listing: ListingWithPhotos) => void;
}

/**
 * Width of the revealed swipe panel: two 64px actions. Kept in JS because the drag is driven by
 * an inline transform, so there is a single source of truth; the SCSS sizes each action from
 * `--spacing-1000` (64px) to match.
 */
const SWIPE_REVEAL_PX = 128;

/** How far the row must travel before releasing snaps it open rather than shut. */
const SWIPE_THRESHOLD_PX = 48;

function getDaysListed(listing: ListingWithPhotos): number {
  const dateStr = listing.published_at ?? listing.created_at;
  const diff = Date.now() - new Date(dateStr).getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

function formatAge(days: number): string {
  if (days === 0) return 'Listed today';
  return `Listed ${days}d ago`;
}

function formatCount(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export default function ListingRow({
  listing,
  onActionsClick,
  onPriceClick,
  onDeleteClick,
}: ListingRowProps) {
  const status = listing.status as ListingStatus;
  const thumbnail = listing.listing_photos?.[0]?.thumbnail_url ?? listing.cover_photo_url;
  const daysListed = getDaysListed(listing);
  const isDraft = status === 'draft';
  const isSold = status === 'sold';
  const isActive = status === 'active';
  const hasDetailPage = status === 'active' || status === 'sold';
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
    <Image src={thumbnail} alt={listing.title} fill sizes="52px" style={{ objectFit: 'cover' }} />
  ) : (
    <span className={styles.thumbnailEmpty} aria-hidden="true">
      <HiOutlineCamera size={20} />
    </span>
  );

  return (
    <div className={`${styles.row}${isSold ? ` ${styles.sold}` : ''}`}>
      {hasSwipeActions && (
        <div className={styles.swipeActions} inert={!isSwipeOpen}>
          <Link href={editHref} className={styles.swipeEdit} onClick={closeSwipe}>
            <HiOutlinePencil size={18} aria-hidden="true" />
            Edit
          </Link>
          <button
            type="button"
            className={styles.swipeDelete}
            onClick={() => {
              closeSwipe();
              if (onDeleteClick) {
                onDeleteClick(listing);
              } else {
                onActionsClick?.(listing);
              }
            }}
          >
            <HiOutlineTrash size={18} aria-hidden="true" />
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
          <Link href={detailHref} className={styles.thumbnail} tabIndex={-1} aria-hidden="true">
            {thumbnailContent}
          </Link>
        ) : (
          <span className={styles.thumbnail}>{thumbnailContent}</span>
        )}

        <div className={styles.info}>
          {hasDetailPage ? (
            <Link href={detailHref} className={styles.title}>
              {listing.title}
            </Link>
          ) : (
            <p className={styles.title}>{listing.title}</p>
          )}
          <p className={styles.metrics}>
            <span className={styles.stat}>{formatCount(listing.view_count, 'view', 'views')}</span>
            <span className={styles.separator} aria-hidden="true">
              ·
            </span>
            <span className={styles.stat}>{listing.watcher_count} watching</span>
            <span className={styles.separator} aria-hidden="true">
              ·
            </span>
            <span className={styles.stat}>{formatAge(daysListed)}</span>
          </p>
        </div>

        <div className={styles.trailing}>
          {isPriceEditable ? (
            <button
              type="button"
              className={`${styles.price} ${styles.priceEditable}`}
              onClick={() => onPriceClick?.(listing)}
              aria-label={`Edit price: ${price}`}
            >
              {price}
            </button>
          ) : (
            <span className={styles.price}>{price}</span>
          )}
          <Pill color={LISTING_STATUS_COLORS[status]} className={isSold ? styles.soldPill : ''}>
            {LISTING_STATUS_LABELS[status]}
          </Pill>
        </div>

        {onActionsClick && (
          <button
            type="button"
            className={styles.menuButton}
            onClick={() => {
              closeSwipe();
              onActionsClick(listing);
            }}
            aria-label={`Actions for ${listing.title}`}
          >
            <HiOutlineDotsVertical size={20} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
