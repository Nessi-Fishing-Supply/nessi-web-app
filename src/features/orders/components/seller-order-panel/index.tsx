'use client';

import Image from 'next/image';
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
import { useAuth } from '@/features/auth/context';
import { buyerOrderTimeline, toBuyerOrderInput } from '@/features/orders/utils/buyer-order-status';
import {
  SELLER_TONE_PILL,
  describeSellerOrder,
  sellerNetCents,
  toSellerOrderInput,
  type SellerOrderAction,
} from '@/features/orders/utils/seller-order-status';
import { getTrackingUrl } from '@/features/orders/utils/get-tracking-url';
import { formatPriceExact } from '@/features/shared/utils/format';
import type { OrderWithListing } from '@/features/orders/types/order';
import styles from './seller-order-panel.module.scss';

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
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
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
  const { user } = useAuth();
  const input = toSellerOrderInput(order);
  const view = describeSellerOrder(input, { payoutsReady });
  const { steps, currentStep } = buyerOrderTimeline(toBuyerOrderInput(order));
  const isPickup = order.fulfillment_method === 'pickup';
  const buyerName = input.buyerName ?? 'Former member';
  const address = order.shipping_address as ShippingAddress | null;
  const lines = address ? addressLines(address) : [];
  const openDispute = order.disputes?.find((d) => d.status === 'open') ?? null;
  const itemCents = order.amount_cents - order.shipping_cost_cents;
  const trackingUrl =
    order.carrier && order.tracking_number
      ? getTrackingUrl(order.carrier, order.tracking_number)
      : null;
  const headlineId = `sale-${order.id}-headline`;

  const messageBuyer = useCreateThread({
    onSuccess: (thread) => router.push(`/dashboard/messages/${thread.id}`),
    onError: () =>
      showToast({
        type: 'error',
        message: 'Couldn’t open the conversation',
        description: 'Please try again.',
      }),
  });

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast({
        type: 'success',
        message: 'Address copied',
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

  function actionButton(action: SellerOrderAction, variant: 'primary' | 'secondary') {
    switch (action) {
      case 'ship':
        return (
          <Button key={action} variant={variant} fullWidth onClick={onShip}>
            Mark as shipped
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
            Mark as picked up
          </Button>
        );
      case 'message_buyer':
        if (!order.buyer_id || !user) return null;
        return (
          <Button
            key={action}
            variant={variant}
            fullWidth
            loading={messageBuyer.isPending}
            onClick={() =>
              messageBuyer.mutate({
                type: 'direct',
                participantIds: [user.id, order.buyer_id!],
                roles: ['initiator', 'recipient'],
              })
            }
          >
            {`Message ${buyerName}`}
          </Button>
        );
    }
  }

  const buttons = [
    view.primary ? actionButton(view.primary, 'primary') : null,
    ...view.secondary.map((action) => actionButton(action, 'secondary')),
  ].filter(Boolean);

  return (
    <div className={styles.panel}>
      <div className={styles.topRow}>
        <Pill color={SELLER_TONE_PILL[view.tone]}>{view.label}</Pill>
        <button
          type="button"
          className={styles.closeBtn}
          onClick={onClose}
          aria-label="Close sale details"
        >
          <HiOutlineX aria-hidden="true" />
        </button>
      </div>

      <section className={styles.status} aria-labelledby={headlineId}>
        <h2 id={headlineId} className={styles.headline}>
          {view.headline}
        </h2>
        <p className={styles.nextStep}>{view.nextStep}</p>
        {buttons.length > 0 && <div className={styles.actions}>{buttons}</div>}
      </section>

      {order.status === 'disputed' && <OrderReviewNotice role="seller" dispute={openDispute} />}

      <section className={styles.item} aria-label="Item">
        <Link href={`/listing/${order.listing_id}`} className={styles.itemThumb} tabIndex={-1}>
          {order.listing?.cover_photo_url ? (
            <Image
              src={order.listing.cover_photo_url}
              alt=""
              fill
              sizes="(max-width: 480px) 80px, 96px"
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <span className={styles.placeholder} aria-hidden="true" />
          )}
        </Link>
        <div className={styles.itemInfo}>
          <Link href={`/listing/${order.listing_id}`} className={styles.itemTitle}>
            {order.listing?.title ?? 'Item'}
          </Link>
          <p className={styles.soldBy}>
            Bought by <span className={styles.sellerName}>{buyerName}</span>
          </p>
          {order.quantity > 1 && <p className={styles.soldBy}>Quantity {order.quantity}</p>}
        </div>
      </section>

      <section className={styles.block} aria-labelledby={`sale-${order.id}-delivery`}>
        <div className={styles.blockHeader}>
          <h3 id={`sale-${order.id}-delivery`} className={styles.blockTitle}>
            {isPickup ? 'Local pickup' : 'Ship to'}
          </h3>
          {!isPickup && lines.length > 0 && (
            <button type="button" className={styles.copyBtn} onClick={() => void copyAddress()}>
              <HiOutlineClipboardCopy aria-hidden="true" />
              Copy address
            </button>
          )}
        </div>
        {isPickup ? (
          <p className={styles.blockText}>
            <HiOutlineLocationMarker className={styles.inlineIcon} aria-hidden="true" />
            The buyer collects it from you.
            <span className={styles.blockHint}>
              Agree the time and place with {buyerName} by message. Meet somewhere public, and hand
              it over once they’ve seen it.
            </span>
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
          Your money
        </h3>
        <p className={styles.moneyLine}>{view.money.sentence}</p>
        <dl className={styles.priceList}>
          <div className={styles.priceRow}>
            <dt>Item</dt>
            <dd>{formatPriceExact(itemCents)}</dd>
          </div>
          <div className={styles.priceRow}>
            <dt>{isPickup ? 'Local pickup' : 'Shipping paid by the buyer'}</dt>
            <dd>
              {order.shipping_cost_cents > 0 ? formatPriceExact(order.shipping_cost_cents) : 'Free'}
            </dd>
          </div>
          <div className={styles.priceRow}>
            <dt>Nessi fee</dt>
            <dd>−{formatPriceExact(order.nessi_fee_cents)}</dd>
          </div>
          <div className={`${styles.priceRow} ${styles.priceTotal}`}>
            <dt>You receive</dt>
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
