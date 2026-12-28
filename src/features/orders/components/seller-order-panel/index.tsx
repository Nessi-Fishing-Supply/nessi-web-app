'use client';

import { useRef } from 'react';
import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { coverFocus } from '@/features/listings/utils/photo-focus';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  HiOutlineClipboardCopy,
  HiOutlineExternalLink,
  HiOutlineLocationMarker,
  HiOutlineX,
} from 'react-icons/hi';
import Button from '@/components/controls/button';
import Pill from '@/components/indicators/pill';
import { useToast } from '@/components/indicators/toast/context';
import OrderTimeline from '@/features/orders/components/order-timeline';
import OrderReviewNotice from '@/features/orders/components/order-review-notice';
import { useCreateThread } from '@/features/messaging/hooks/use-create-thread';
import { buyerOrderTimeline, toBuyerOrderInput } from '@/features/orders/utils/buyer-order-status';
import {
  SELLER_TONE_PILL,
  describeSellerOrder,
  sellerNetCents,
  sellerPickupNote,
  toSellerOrderInput,
  type SellerOrderAction,
} from '@/features/orders/utils/seller-order-status';
import { getTrackingUrl } from '@/features/orders/utils/get-tracking-url';
import {
  EMPHASIS_VARIANT,
  orderActionButtons,
  type ActionEmphasis,
} from '@/features/orders/utils/order-actions';
import { formatPriceExact } from '@/features/shared/utils/format';
import type { OrderWithListing } from '@/features/orders/types/order';
// One stylesheet for both sides of an order: the buyer's panel owns it.
import styles from '@/features/orders/components/order-detail-panel/order-detail-panel.module.scss';
import { formatDate } from '@/features/shared/utils/dates';
import { useRecoverFocus } from '@/features/shared/hooks/use-recover-focus';

type ShippingAddress = {
  name?: string;
  phone?: string | null;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
};

interface SellerOrderPanelProps {
  order: OrderWithListing;
  /** True when the seller has a connected payout account. */
  payoutsReady: boolean;
  onClose: () => void;
  onShip: () => void;
  onMarkPickedUp: () => void;
  markPickedUpPending?: boolean;
}

/** The address as it goes on a label, one line per line. */
export function addressLines(address: ShippingAddress): string[] {
  return [
    address.name,
    address.line1,
    address.line2,
    `${address.city}, ${address.state} ${address.zip}`,
    address.phone ?? undefined,
  ].filter((line): line is string => Boolean(line && line.trim()));
}

function longDate(iso: string): string {
  return formatDate(iso);
}

/**
 * The seller's order page: what sold, to whom, where it goes, what to do now and where the money
 * is. Every word about the order's state comes from `describeSellerOrder`, which the Sales rows
 * read too, so the row and the page never disagree.
 */
export default function SellerOrderPanel({
  order,
  payoutsReady,
  onClose,
  onShip,
  onMarkPickedUp,
  markPickedUpPending = false,
}: SellerOrderPanelProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const input = toSellerOrderInput(order);
  const view = describeSellerOrder(input, { payoutsReady });
  const { steps, currentStep } = buyerOrderTimeline(toBuyerOrderInput(order));
  const isPickup = order.fulfillment_method === 'pickup';
  const buyerName = input.buyerName ?? 'Former Member';
  const address = order.shipping_address as ShippingAddress | null;
  const lines = address ? addressLines(address) : [];
  const openDispute = order.disputes?.find((d) => d.status === 'open') ?? null;
  const itemCents = order.amount_cents - order.shipping_cost_cents;
  const trackingUrl =
    order.carrier && order.tracking_number
      ? getTrackingUrl(order.carrier, order.tracking_number)
      : null;
  const headlineId = `sale-${order.id}-headline`;

  // Mark as shipped / Mark as picked up are gone once the status moves on; focus the new headline
  // and say it, rather than dropping the reader to the top of the page.
  const panelRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  useRecoverFocus(panelRef, headlineRef, `${order.status}:${view.headline}`, () => view.headline);

  const messageBuyer = useCreateThread({
    onSuccess: (thread) => router.push(`/dashboard/messages/${thread.id}`),
    onError: () =>
      showToast({
        type: 'error',
        message: 'Couldn’t open the conversation',
        description: 'Try again.',
      }),
  });

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast({
        type: 'success',
        message: 'Address Copied',
        description: 'Paste it into your shipping label.',
      });
    } catch {
      showToast({
        type: 'error',
        message: 'Couldn’t copy the address',
        description: 'Select it and copy it by hand.',
      });
    }
  }

  function actionButton(action: SellerOrderAction, emphasis: ActionEmphasis) {
    const variant = EMPHASIS_VARIANT[emphasis];
    switch (action) {
      case 'ship':
        return (
          <Button key={action} variant={variant} fullWidth onClick={onShip}>
            Mark as Shipped
          </Button>
        );
      case 'mark_picked_up':
        return (
          <Button
            key={action}
            variant={variant}
            fullWidth
            loading={markPickedUpPending}
            onClick={onMarkPickedUp}
          >
            Mark as Picked Up
          </Button>
        );
      case 'message_buyer':
        if (!order.buyer_id) return null;
        return (
          <Button
            key={action}
            variant={variant}
            fullWidth
            loading={messageBuyer.isPending}
            // As the shop for a shop sale; the server decides from the order.
            onClick={() => messageBuyer.mutate({ orderId: order.id })}
          >
            {`Message ${buyerName}`}
          </Button>
        );
    }
  }

  const buttons = orderActionButtons(view)
    .map(({ action, emphasis }) => actionButton(action, emphasis))
    .filter(Boolean);
  const pickupNote = sellerPickupNote(input);

  return (
    <div className={styles.panel} ref={panelRef}>
      <div className={styles.topRow}>
        <Pill color={SELLER_TONE_PILL[view.tone]}>{view.label}</Pill>
        <Button
          iconOnly
          variant="quiet"
          className={styles.closeBtn}
          onClick={onClose}
          ariaLabel="Close Sale Details"
        >
          <HiOutlineX aria-hidden="true" />
        </Button>
      </div>

      <section className={styles.status} aria-labelledby={headlineId}>
        <h2 id={headlineId} className={styles.headline} ref={headlineRef}>
          {view.headline}
        </h2>
        <p className={styles.nextStep}>{view.nextStep}</p>
        {buttons.length > 0 && <div className={styles.actions}>{buttons}</div>}
      </section>

      {order.status === 'disputed' && <OrderReviewNotice role="seller" dispute={openDispute} />}

      <section className={styles.item} aria-label="Item">
        {/* A picture, not a second link: the title beside it is the one link to the listing
            (audit A-M12; a hidden duplicate link still surfaced as a link with no name). */}
        <span className={styles.itemThumb} aria-hidden="true">
          {order.listing?.cover_photo_url ? (
            <Photo
              {...listingThumbnail(order.listing.cover_photo_url)!}
              focus={coverFocus(order.listing)}
              alt=""
              fill
              sizes="(max-width: 480px) 80px, 96px"
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <span className={styles.placeholder} aria-hidden="true" />
          )}
        </span>
        <div className={styles.itemInfo}>
          <Link href={`/listing/${order.listing_id}`} className={styles.itemTitle}>
            {order.listing?.title ?? 'Item'}
          </Link>
          <p className={styles.soldBy}>
            Bought By <span className={styles.sellerName}>{buyerName}</span>
          </p>
          {order.quantity > 1 && <p className={styles.soldBy}>Quantity {order.quantity}</p>}
        </div>
      </section>

      <section className={styles.block} aria-labelledby={`sale-${order.id}-delivery`}>
        <div className={styles.blockHeader}>
          <h3 id={`sale-${order.id}-delivery`} className={styles.blockTitle}>
            {isPickup ? 'Local Pickup' : 'Ship To'}
          </h3>
          {!isPickup && lines.length > 0 && (
            <button type="button" className={styles.copyBtn} onClick={() => void copyAddress()}>
              <HiOutlineClipboardCopy aria-hidden="true" />
              Copy Address
            </button>
          )}
        </div>
        {isPickup ? (
          <p className={styles.blockText}>
            <HiOutlineLocationMarker className={styles.inlineIcon} aria-hidden="true" />
            {pickupNote?.summary}
            {pickupNote?.hint && <span className={styles.blockHint}>{pickupNote.hint}</span>}
          </p>
        ) : lines.length > 0 ? (
          <address className={styles.address}>
            {lines.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </address>
        ) : (
          <p className={styles.blockText}>No address was recorded for this order.</p>
        )}

        {!isPickup && order.tracking_number && (
          <p className={styles.tracking}>
            <span className={styles.trackingLabel}>Tracking</span>
            {order.carrier && <span>{order.carrier}</span>}
            {trackingUrl ? (
              <a
                href={trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.trackingLink}
              >
                {order.tracking_number}
                <HiOutlineExternalLink aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : (
              <span>{order.tracking_number}</span>
            )}
          </p>
        )}
      </section>

      <section className={styles.block} aria-labelledby={`sale-${order.id}-money`}>
        <h3 id={`sale-${order.id}-money`} className={styles.blockTitle}>
          Your Money
        </h3>
        <p className={styles.moneyLine}>{view.money.sentence}</p>
        <dl className={styles.priceList}>
          <div className={styles.priceRow}>
            <dt>Item</dt>
            <dd>{formatPriceExact(itemCents)}</dd>
          </div>
          <div className={styles.priceRow}>
            <dt>{isPickup ? 'Local Pickup' : 'Shipping Paid by the Buyer'}</dt>
            <dd>
              {order.shipping_cost_cents > 0 ? formatPriceExact(order.shipping_cost_cents) : 'Free'}
            </dd>
          </div>
          <div className={styles.priceRow}>
            <dt>Nessi Fee</dt>
            <dd>−{formatPriceExact(order.nessi_fee_cents)}</dd>
          </div>
          <div className={`${styles.priceRow} ${styles.priceTotal}`}>
            <dt>You Receive</dt>
            <dd>{formatPriceExact(sellerNetCents(order))}</dd>
          </div>
        </dl>
        <p className={styles.orderMeta}>Sold {longDate(order.created_at)}</p>
      </section>

      <section className={styles.block} aria-labelledby={`sale-${order.id}-progress`}>
        <h3 id={`sale-${order.id}-progress`} className={styles.blockTitle}>
          Progress
        </h3>
        <OrderTimeline
          steps={steps.map((step) => ({ label: step.label, timestamp: step.date ?? undefined }))}
          currentStep={currentStep}
        />
      </section>
    </div>
  );
}
