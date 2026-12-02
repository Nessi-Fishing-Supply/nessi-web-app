'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { HiOutlineX } from 'react-icons/hi';
import OrderTimeline from '@/features/orders/components/order-timeline';
import OrderStatusBadge from '@/features/orders/components/order-status-badge';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import LeaveReview from '@/features/reviews/components/leave-review';
import { useAcceptOrder } from '@/features/orders/hooks/use-accept-order';
import { useConfirmDelivery } from '@/features/orders/hooks/use-confirm-delivery';
import { useCreateThread } from '@/features/messaging/hooks/use-create-thread';
import OrderReviewNotice from '@/features/orders/components/order-review-notice';
import ReportProblemModal from '@/features/orders/components/report-problem-modal';
import {
  canBuyerAccept,
  canBuyerConfirmDelivery,
  canBuyerReportProblem,
} from '@/features/orders/utils/lifecycle';
import { useToast } from '@/components/indicators/toast/context';
import { formatPriceExact } from '@/features/shared/utils/format';
import { getTimelineSteps } from '@/features/orders/utils/get-timeline-steps';
import { getTrackingUrl } from '@/features/orders/utils/get-tracking-url';
import type { OrderStatus, OrderWithListing } from '@/features/orders/types/order';
import styles from './order-detail-panel.module.scss';

interface OrderDetailPanelProps {
  order: OrderWithListing;
  onClose: () => void;
}

export default function OrderDetailPanel({ order, onClose }: OrderDetailPanelProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [showAcceptDialog, setShowAcceptDialog] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  const acceptOrder = useAcceptOrder({
    onSuccess: () => {
      setShowAcceptDialog(false);
      showToast({
        type: 'success',
        message: 'Delivery confirmed',
        description: 'Funds have been released to the seller.',
      });
    },
    onError: () => {
      showToast({
        type: 'error',
        message: 'Failed to confirm delivery',
        description: 'Please try again.',
      });
    },
  });

  const confirmDelivery = useConfirmDelivery({
    onSuccess: () => {
      showToast({
        type: 'success',
        message: 'Marked as arrived',
        description: 'You have 3 days to check it over before the seller is paid.',
      });
    },
    onError: () => {
      showToast({
        type: 'error',
        message: 'Couldn’t update the order',
        description: 'Please try again.',
      });
    },
  });

  // A pickup order never ships: the buyer arranges the handover with the seller by message and
  // confirms receipt with the same "it arrived" action as a shipped order.
  const isPickup = order.fulfillment_method === 'pickup';
  const messageSeller = useCreateThread({
    onSuccess: (thread) => router.push(`/dashboard/messages/${thread.id}`),
    onError: () =>
      showToast({
        type: 'error',
        message: 'Couldn’t open the conversation',
        description: 'Please try again.',
      }),
  });

  const status = order.status as OrderStatus;
  const { steps, currentStep } = getTimelineSteps(order);
  const canAccept = canBuyerAccept(status, order.fulfillment_method);
  const canMarkArrived = canBuyerConfirmDelivery(status, order.fulfillment_method);
  // From shipment to the end of the 3-day check, never once the money has moved.
  const canReport = canBuyerReportProblem(order);
  const openDispute = order.disputes?.find((d) => d.status === 'open') ?? null;
  // `amount_cents` is what the buyer was charged, shipping included.
  const itemCents = order.amount_cents - order.shipping_cost_cents;
  const totalCents = order.amount_cents;
  const trackingUrl =
    order.carrier && order.tracking_number
      ? getTrackingUrl(order.carrier, order.tracking_number)
      : null;

  const shippingAddress = order.shipping_address as {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  } | null;

  const sellerName = `${order.seller.first_name} ${order.seller.last_name}`;

  return (
    <div className={styles.panel}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h2 className={styles.heading}>Order details</h2>
          <OrderStatusBadge status={status} />
        </div>
        <button
          type="button"
          className={styles.closeBtn}
          onClick={onClose}
          aria-label="Close order details"
        >
          <HiOutlineX aria-hidden="true" />
        </button>
      </div>

      {/* Listing info */}
      <div className={styles.listingCard}>
        <div className={styles.listingThumb}>
          {order.listing?.cover_photo_url ? (
            <Image
              src={order.listing.cover_photo_url}
              alt={order.listing.title ?? 'Order item'}
              fill
              sizes="(max-width: 480px) 80px, 100px"
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <div className={styles.placeholder} aria-hidden="true" />
          )}
        </div>
        <div className={styles.listingInfo}>
          <p className={styles.listingTitle}>{order.listing?.title ?? 'Item'}</p>
          <p className={styles.sellerName}>
            Sold by <span className={styles.sellerLabel}>{sellerName}</span>
          </p>
        </div>
      </div>

      {/* Price breakdown */}
      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Price breakdown</h3>
        <dl className={styles.priceList}>
          <div className={styles.priceRow}>
            <dt>Item price</dt>
            <dd>{formatPriceExact(itemCents)}</dd>
          </div>
          {isPickup ? (
            <div className={styles.priceRow}>
              <dt>Local pickup</dt>
              <dd>{formatPriceExact(0)}</dd>
            </div>
          ) : (
            order.shipping_cost_cents > 0 && (
              <div className={styles.priceRow}>
                <dt>Shipping</dt>
                <dd>{formatPriceExact(order.shipping_cost_cents)}</dd>
              </div>
            )
          )}
          <div className={`${styles.priceRow} ${styles.priceTotal}`}>
            <dt>Total</dt>
            <dd>{formatPriceExact(totalCents)}</dd>
          </div>
        </dl>
      </div>

      {/* Order timeline */}
      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Order progress</h3>
        <OrderTimeline steps={steps} currentStep={currentStep} />
      </div>

      {/* Local pickup replaces tracking and the shipping address */}
      {isPickup && (
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Local pickup</h3>
          <p className={styles.pickupNote}>
            Nothing ships. Arrange a time and place with {sellerName} by message, then tell us once
            you have it. Your payment stays held until you do.
          </p>
          {order.buyer_id && (
            <button
              type="button"
              className={styles.arrivedBtn}
              onClick={() =>
                messageSeller.mutate({
                  type: 'inquiry',
                  participantIds: [order.buyer_id!, order.seller_id],
                  roles: ['buyer', 'seller'],
                  listingId: order.listing_id,
                })
              }
              aria-busy={messageSeller.isPending}
              disabled={messageSeller.isPending}
            >
              {messageSeller.isPending ? 'Opening chat…' : 'Message the seller'}
            </button>
          )}
        </div>
      )}

      {/* Tracking info */}
      {!isPickup && order.tracking_number && (
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Tracking</h3>
          <p className={styles.trackingInfo}>
            {order.carrier && <span className={styles.carrier}>{order.carrier}</span>}
            {trackingUrl ? (
              <a
                href={trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.trackingLink}
              >
                {order.tracking_number}
              </a>
            ) : (
              <span>{order.tracking_number}</span>
            )}
          </p>
        </div>
      )}

      {/* Shipping address */}
      {!isPickup && shippingAddress && (
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Shipping address</h3>
          <address className={styles.shippingAddress}>
            <span>{shippingAddress.line1}</span>
            {shippingAddress.line2 && <span>{shippingAddress.line2}</span>}
            <span>
              {shippingAddress.city}, {shippingAddress.state} {shippingAddress.zip}
            </span>
            <span>{shippingAddress.country}</span>
          </address>
        </div>
      )}

      {/* Verification deadline notice */}
      {(status === 'delivered' || status === 'verification') && order.verification_deadline && (
        <p className={styles.verificationNotice}>
          You have until{' '}
          {new Date(order.verification_deadline).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}{' '}
          to check it over. If you do nothing, the seller is paid then.
        </p>
      )}

      {/* Accept delivery action */}
      {canAccept && (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.acceptBtn}
            onClick={() => setShowAcceptDialog(true)}
            aria-busy={acceptOrder.isPending}
            disabled={acceptOrder.isPending}
          >
            {acceptOrder.isPending ? 'Processing...' : 'Item arrived as described'}
          </button>
          {canMarkArrived && (
            <button
              type="button"
              className={styles.arrivedBtn}
              onClick={() => confirmDelivery.mutate(order.id)}
              aria-busy={confirmDelivery.isPending}
              disabled={confirmDelivery.isPending}
            >
              {confirmDelivery.isPending
                ? 'Updating…'
                : isPickup
                  ? 'I’ve collected it — I’m still checking it'
                  : 'It arrived — I’m still checking it'}
            </button>
          )}
          {canReport && (
            <p className={styles.disputeNote}>
              Not as described, damaged or missing?{' '}
              <button
                type="button"
                className={styles.disputeLink}
                onClick={() => setShowReportModal(true)}
              >
                Report a problem
              </button>
            </p>
          )}
        </div>
      )}

      {/* A reported (or card-disputed) order: frozen until the team resolves it by hand. */}
      {status === 'disputed' && <OrderReviewNotice role="buyer" dispute={openDispute} />}

      <ReportProblemModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        orderId={order.id}
        onReported={() => {
          setShowReportModal(false);
          showToast({
            type: 'success',
            message: 'Report sent',
            description: 'Your payment is on hold. We review it and email you.',
          });
        }}
      />

      {/* Review entry point — renders only for the buyer of a released order (src/features/reviews) */}
      <LeaveReview
        orderId={order.id}
        status={status}
        itemTitle={order.listing?.title ?? 'your order'}
      />

      <ConfirmationDialog
        isOpen={showAcceptDialog}
        onClose={() => setShowAcceptDialog(false)}
        onConfirm={() => acceptOrder.mutate(order.id)}
        title="Confirm delivery"
        message="This will release the funds to the seller. This action cannot be undone."
        confirmLabel="Confirm & release funds"
      />
    </div>
  );
}
