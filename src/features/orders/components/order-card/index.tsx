'use client';

import Image from 'next/image';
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

import styles from './order-card.module.scss';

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
  const sellerName = orderSellerDisplay(order).name;
  const date = new Date(order.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <article
      role="button"
      tabIndex={0}
      className={`${styles.card} ${isSelected ? styles.selected : ''}`}
      aria-pressed={isSelected}
      aria-label={`Order: ${title}, ${statusLabel}, ${price}`}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.();
        }
      }}
    >
      <div className={styles.thumbnail}>
        {order.listing?.cover_photo_url ? (
          <Image
            src={order.listing.cover_photo_url}
            alt={title}
            fill
            sizes="80px"
            style={{ objectFit: 'cover' }}
          />
        ) : (
          <div className={styles.placeholder} aria-hidden="true">
            <HiOutlinePhotograph />
          </div>
        )}
      </div>
      <div className={styles.details}>
        <p className={styles.title}>{title}</p>
        <p className={styles.seller}>{sellerName}</p>
        <p className={styles.meta}>
          <span>{date}</span>
          <span className={styles.dot} aria-hidden="true">
            ·
          </span>
          <span>{price}</span>
        </p>
      </div>
      <div className={styles.status}>
        <Pill color={BUYER_TONE_PILL[view.tone]}>{statusLabel}</Pill>
      </div>
    </article>
  );
}
