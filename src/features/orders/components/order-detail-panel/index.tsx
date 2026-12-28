'use client';

import { useRef, useState } from 'react';
import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { coverFocus } from '@/features/listings/utils/photo-focus';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { HiOutlineX, HiOutlineLocationMarker, HiOutlineExternalLink } from 'react-icons/hi';
import Button from '@/components/controls/button';
import Pill from '@/components/indicators/pill';
import OrderTimeline from '@/features/orders/components/order-timeline';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import LeaveReview from '@/features/reviews/components/leave-review';
import { useAcceptOrder } from '@/features/orders/hooks/use-accept-order';
import { useConfirmDelivery } from '@/features/orders/hooks/use-confirm-delivery';
import { useCreateThread } from '@/features/messaging/hooks/use-create-thread';
import OrderReviewNotice from '@/features/orders/components/order-review-notice';
import dynamic from 'next/dynamic';
import { useDeferredMount } from '@/features/shell/hooks/use-deferred-mount';
import {
  VERIFICATION_WINDOW_DAYS,
  availableProblemReasons,
} from '@/features/orders/utils/lifecycle';
import {
  BUYER_TONE_PILL,
  buyerOrderTimeline,
  describeBuyerOrder,
  orderSellerDisplay,
  toBuyerOrderInput,
  type BuyerOrderAction,
} from '@/features/orders/utils/buyer-order-status';
import { useToast } from '@/components/indicators/toast/context';
import { formatPriceExact } from '@/features/shared/utils/format';
import { getTrackingUrl } from '@/features/orders/utils/get-tracking-url';
import {
  EMPHASIS_VARIANT,
  orderActionButtons,
  type ActionEmphasis,
} from '@/features/orders/utils/order-actions';
import type { OrderWithListing } from '@/features/orders/types/order';
import styles from './order-detail-panel.module.scss';
import { formatDate } from '@/features/shared/utils/dates';
import { useRecoverFocus } from '@/features/shared/hooks/use-recover-focus';

// Opened from one button on a stalled or disputed order: its code loads when the panel is idle or
// the moment it opens, not with every order panel.
const ReportProblemModal = dynamic(
  () => import('@/features/orders/components/report-problem-modal'),
  { ssr: false },
);

interface OrderDetailPanelProps {
  order: OrderWithListing;
  onClose: () => void;
}

type ShippingAddress = {
  name?: string;
  phone?: string | null;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
};

function longDate(iso: string): string {
  return formatDate(iso);
}

/**
 * The buyer's order page: what they bought, where it is, what happens next and the one thing they
 * can do now. Every word about the order's state comes from `describeBuyerOrder`, the same function
 * the orders list reads, so the list and the page never disagree.
 */
export default function OrderDetailPanel({ order, onClose }: OrderDetailPanelProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [showAcceptDialog, setShowAcceptDialog] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const reportMounted = useDeferredMount(showReportModal);

  const seller = orderSellerDisplay(order);
  const view = describeBuyerOrder(toBuyerOrderInput(order));
  const { steps, currentStep } = buyerOrderTimeline(toBuyerOrderInput(order));
  const reasons = availableProblemReasons(order);
  const isPickup = order.fulfillment_method === 'pickup';
  const { pickupPlace, sellerGone } = toBuyerOrderInput(order);
  const openDispute = order.disputes?.find((d) => d.status === 'open') ?? null;

  // The action that changes the status ("It arrived", "It's as described") is gone afterwards; put
  // focus on the new headline and say it, rather than dropping the reader to the top of the page.
  const panelRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  useRecoverFocus(panelRef, headlineRef, `${order.status}:${view.headline}`, () => view.label);

  const acceptOrder = useAcceptOrder({
    onSuccess: () => {
      setShowAcceptDialog(false);
      showToast({
        type: 'success',
        message: 'Order Complete',
        description: `${seller.name} has been paid. Thanks for buying on Nessi.`,
      });
    },
    onError: () => {
      showToast({
        type: 'error',
        message: 'Couldn’t complete the order',
        description: 'Your payment is still held. Try again.',
      });
    },
  });

  const confirmDelivery = useConfirmDelivery({
    onSuccess: () => {
      showToast({
        type: 'success',
        message: isPickup ? 'Marked as Collected' : 'Marked as Arrived',
        description: `You have ${VERIFICATION_WINDOW_DAYS} days to check it over before the seller is paid.`,
      });
    },
    onError: () => {
      showToast({
        type: 'error',
        message: 'Couldn’t update the order',
        description: 'Try again.',
      });
    },
  });

  const messageSeller = useCreateThread({
    onSuccess: (thread) => router.push(`/dashboard/messages/${thread.id}`),
    onError: () =>
      showToast({
        type: 'error',
        message: 'Couldn’t open the conversation',
        description: 'Try again.',
      }),
  });

  // `amount_cents` is what the buyer was charged, shipping included.
  const itemCents = order.amount_cents - order.shipping_cost_cents;
  const trackingUrl =
    order.carrier && order.tracking_number
      ? getTrackingUrl(order.carrier, order.tracking_number)
      : null;
  const address = order.shipping_address as ShippingAddress | null;

  function actionButton(action: BuyerOrderAction, emphasis: ActionEmphasis) {
    const variant = EMPHASIS_VARIANT[emphasis];
    switch (action) {
      case 'message_seller':
        if (!order.buyer_id) return null;
        return (
          <Button
            key={action}
            variant={variant}
            fullWidth
            loading={messageSeller.isPending}
            // The server picks who to talk to from the order: the shop for a shop sale.
            onClick={() => messageSeller.mutate({ orderId: order.id })}
          >
            {`Message ${seller.name}`}
          </Button>
        );
      case 'confirm_collected':
      case 'confirm_arrived':
        return (
          <Button
            key={action}
            variant={variant}
            fullWidth
            loading={confirmDelivery.isPending}
            onClick={() => confirmDelivery.mutate(order.id)}
          >
            {action === 'confirm_collected' ? 'I’ve Collected It' : 'It Arrived'}
          </Button>
        );
      case 'accept':
        return (
          <Button
            key={action}
            variant={variant}
            fullWidth
            loading={acceptOrder.isPending}
            onClick={() => setShowAcceptDialog(true)}
          >
            {emphasis === 'primary' ? 'It’s as Described' : 'It Arrived and It’s as Described'}
          </Button>
        );
      // Rendered by LeaveReview below, which knows whether a review is still possible.
      case 'leave_review':
        return null;
    }
  }

  const buttons = orderActionButtons(view)
    .map(({ action, emphasis }) => actionButton(action, emphasis))
    .filter(Boolean);

  return (
    <div className={styles.panel} ref={panelRef}>
      <div className={styles.topRow}>
        <Pill color={BUYER_TONE_PILL[view.tone]}>{view.label}</Pill>
        <Button
          iconOnly
          variant="quiet"
          className={styles.closeBtn}
          onClick={onClose}
          ariaLabel="Close Order Details"
        >
          <HiOutlineX aria-hidden="true" />
        </Button>
      </div>

      {/* Where it stands and what the buyer can do now */}
      <section className={styles.status} aria-labelledby={`order-${order.id}-headline`}>
        <h2 id={`order-${order.id}-headline`} className={styles.headline} ref={headlineRef}>
          {view.headline}
        </h2>
        <p className={styles.nextStep}>{view.nextStep}</p>

        {buttons.length > 0 && <div className={styles.actions}>{buttons}</div>}

        {view.reportNote && (
          <p className={styles.reportNote}>
            {view.reportNote}{' '}
            {view.report && reasons.length > 0 && (
              <button
                type="button"
                className={styles.reportLink}
                onClick={() => setShowReportModal(true)}
              >
                {view.report === 'not_shipped' ? 'Report It' : 'Report a Problem'}
              </button>
            )}
          </p>
        )}
      </section>

      {order.status === 'disputed' && openDispute && (
        <OrderReviewNotice role="buyer" dispute={openDispute} reportOnly />
      )}

      <LeaveReview
        orderId={order.id}
        status={order.status}
        itemTitle={order.listing?.title ?? 'your order'}
        fulfillmentMethod={order.fulfillment_method}
      />

      {/* The gear */}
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
          {/* After a block the listing page is not-found for the buyer: name it, link nowhere. */}
          {order.listing_reachable === false ? (
            <p className={styles.itemTitleStatic}>{order.listing?.title ?? 'Item'}</p>
          ) : (
            <Link href={`/listing/${order.listing_id}`} className={styles.itemTitle}>
              {order.listing?.title ?? 'Item'}
            </Link>
          )}
          <p className={styles.soldBy}>
            Sold By{' '}
            {seller.href && order.listing_reachable !== false ? (
              <Link href={seller.href} className={styles.sellerLink}>
                {seller.name}
              </Link>
            ) : (
              <span className={styles.sellerName}>{seller.name}</span>
            )}
          </p>
          {order.quantity > 1 && <p className={styles.soldBy}>Quantity {order.quantity}</p>}
        </div>
      </section>

      {/* Where it goes */}
      <section className={styles.block} aria-labelledby={`order-${order.id}-delivery`}>
        <h3 id={`order-${order.id}-delivery`} className={styles.blockTitle}>
          {isPickup ? 'Local Pickup' : 'Shipping To'}
        </h3>
        {isPickup ? (
          <p className={styles.blockText}>
            <HiOutlineLocationMarker className={styles.inlineIcon} aria-hidden="true" />
            {pickupPlace ? `Pickup in ${pickupPlace}` : 'Pickup near the seller'}
            {order.status === 'paid' && !sellerGone && (
              <span className={styles.blockHint}>
                The exact spot and time are agreed with {seller.name} by message.
              </span>
            )}
          </p>
        ) : address ? (
          <address className={styles.address}>
            {address.name && <span>{address.name}</span>}
            <span>{address.line1}</span>
            {address.line2 && <span>{address.line2}</span>}
            <span>
              {address.city}, {address.state} {address.zip}
            </span>
            {address.phone && <span>{address.phone}</span>}
          </address>
        ) : null}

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

      {/* Progress */}
      <section className={styles.block} aria-labelledby={`order-${order.id}-progress`}>
        <h3 id={`order-${order.id}-progress`} className={styles.blockTitle}>
          Progress
        </h3>
        <OrderTimeline
          steps={steps.map((step) => ({ label: step.label, timestamp: step.date ?? undefined }))}
          currentStep={currentStep}
        />
      </section>

      {/* The money */}
      <section className={styles.block} aria-labelledby={`order-${order.id}-paid`}>
        <h3 id={`order-${order.id}-paid`} className={styles.blockTitle}>
          What You Paid
        </h3>
        <dl className={styles.priceList}>
          <div className={styles.priceRow}>
            <dt>Item</dt>
            <dd>{formatPriceExact(itemCents)}</dd>
          </div>
          <div className={styles.priceRow}>
            <dt>{isPickup ? 'Local Pickup' : 'Shipping'}</dt>
            <dd>
              {order.shipping_cost_cents > 0 ? formatPriceExact(order.shipping_cost_cents) : 'Free'}
            </dd>
          </div>
          <div className={`${styles.priceRow} ${styles.priceTotal}`}>
            <dt>Total</dt>
            <dd>{formatPriceExact(order.amount_cents)}</dd>
          </div>
        </dl>
        <p className={styles.orderMeta}>Ordered {longDate(order.created_at)}</p>
      </section>

      {reportMounted ? (
        <ReportProblemModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          orderId={order.id}
          reasons={reasons}
          onReported={() => {
            setShowReportModal(false);
            showToast({
              type: 'success',
              message: 'Report Sent',
              description: 'Your payment is on hold. We review it and email you.',
            });
          }}
        />
      ) : null}

      <ConfirmationDialog
        isOpen={showAcceptDialog}
        onClose={() => setShowAcceptDialog(false)}
        onConfirm={() => acceptOrder.mutate(order.id)}
        title="Pay the seller?"
        message={`${seller.name} is paid now and the order is complete. Only confirm once you have the gear and it’s as described.`}
        confirmLabel="Yes, It’s as Described"
      />
    </div>
  );
}
