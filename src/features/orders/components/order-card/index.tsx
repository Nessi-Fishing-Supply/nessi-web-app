'use client';

import { useId } from 'react';
import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { coverFocus } from '@/features/listings/utils/photo-focus';
import { HiOutlinePhotograph } from 'react-icons/hi';

import Pill from '@/components/indicators/pill';
import { formatPriceExact } from '@/features/shared/utils/format';
import {
  BUYER_TONE_PILL,
  describeBuyerOrder,
  orderSellerDisplay,
  toBuyerOrderInput,
} from '@/features/orders/utils/buyer-order-status';
import type { OrderWithListing } from '@/features/orders/types/order';

import MetaLine from '@/components/indicators/meta-line';
import styles from './order-card.module.scss';
import LocalDate from '@/components/indicators/local-date';

interface OrderCardProps {
  order: OrderWithListing;
  isSelected?: boolean;
  onSelect?: () => void;
}

export default function OrderCard({ order, isSelected = false, onSelect }: OrderCardProps) {
  const title = order.listing?.title ?? 'Item';
  const price = formatPriceExact(order.amount_cents);
  // The same words the order page uses (utils/buyer-order-status.ts).
  const view = describeBuyerOrder(toBuyerOrderInput(order));
  const statusLabel = view.label;
  const statusId = useId();
  const sellerName = orderSellerDisplay(order).name;
  // Server-rendered with the orders query: the viewer's own day from the first paint.
  const date = <LocalDate value={order.created_at} />;

  return (
    // A plain article with a real button inside: the whole card used to be
    // <article role="button" aria-pressed>, whose label replaced its content and whose pressed
    // state read "toggle button, pressed" for "this order is open" (audit A-N2). The button's
    // ::after still makes the whole card the click target.
    <article className={`${styles.card} ${isSelected ? styles.selected : ''}`}>
      <div className={styles.thumbnail}>
        {order.listing?.cover_photo_url ? (
          <Photo
            {...listingThumbnail(order.listing.cover_photo_url)!}
            focus={coverFocus(order.listing)}
            alt={title}
            fill
            sizes="64px"
            style={{ objectFit: 'cover' }}
          />
        ) : (
          <div className={styles.placeholder} aria-hidden="true">
            <HiOutlinePhotograph />
          </div>
        )}
      </div>
      <div className={styles.details}>
        <p className={styles.title}>
          <button
            type="button"
            className={styles.select}
            onClick={onSelect}
            aria-current={isSelected ? 'true' : undefined}
            aria-describedby={statusId}
          >
            <span className={styles.titleText}>{title}</span>
          </button>
        </p>
        <p className={styles.seller}>{sellerName}</p>
        <MetaLine className={styles.meta} parts={[date, price]} />
      </div>
      <div className={styles.status}>
        <span id={statusId}>
          <Pill color={BUYER_TONE_PILL[view.tone]}>{statusLabel}</Pill>
        </span>
      </div>
    </article>
  );
}
