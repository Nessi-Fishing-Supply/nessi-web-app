'use client';

import Link from 'next/link';
import { useState } from 'react';
import Image from 'next/image';

import Pill from '@/components/indicators/pill';
import { formatPriceExact } from '@/features/shared/utils/format';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import OrderReviewNotice from '@/features/orders/components/order-review-notice';
import ShipModal from '@/features/orders/components/ship-modal';
import { useMarkPickedUp } from '@/features/orders/hooks/use-mark-picked-up';
import { useSellerOrders } from '@/features/orders/hooks/use-seller-orders';
import { STATUS_PILL_MAP, STATUS_LABELS } from '@/features/orders/types/order';
import type { OrderStatus } from '@/features/orders/types/order';

import styles from './sales-page.module.scss';

type SalesTab = 'action_required' | 'shipped' | 'under_review' | 'completed';

const TABS: { key: SalesTab; label: string; statuses: string[] }[] = [
  { key: 'action_required', label: 'Action Required', statuses: ['paid'] },
  { key: 'shipped', label: 'Shipped', statuses: ['shipped', 'delivered', 'verification'] },
  // A buyer reported a problem (or the card was disputed): the payment is held for review.
  { key: 'under_review', label: 'Under review', statuses: ['disputed'] },
  { key: 'completed', label: 'Completed', statuses: ['released', 'refunded'] },
];

export default function SalesPage() {
  const [activeTab, setActiveTab] = useState<SalesTab>('action_required');
  const [shipOrderId, setShipOrderId] = useState<string | null>(null);
  const [pickupOrderId, setPickupOrderId] = useState<string | null>(null);
  const [pickupError, setPickupError] = useState<string | null>(null);
  const markPickedUp = useMarkPickedUp({
    onSuccess: () => setPickupError(null),
    onError: (error) => setPickupError(error.message),
  });

  // Fetch all seller orders once — filter client-side per tab for instant switching and accurate count badges.
  // Trade-off: loads all orders upfront. Acceptable for typical seller volumes (<500 orders).
  // If order volume grows significantly, switch to per-tab fetching with useSellerOrders(status).
  const { data: allOrders = [], isLoading } = useSellerOrders();

  const currentTabConfig = TABS.find((t) => t.key === activeTab)!;
  const filteredOrders = allOrders.filter((o) => currentTabConfig.statuses.includes(o.status));

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Sales</h1>

      <nav className={styles.tabs} aria-label="Sales status filter">
        <div className={styles.tabScroller}>
          {TABS.map((tab) => {
            const count = allOrders.filter((o) => tab.statuses.includes(o.status)).length;
            const isActive = activeTab === tab.key;
            // Most sellers never have an order under review; the tab appears when one does.
            if (tab.key === 'under_review' && count === 0 && !isActive) return null;
            return (
              <button
                key={tab.key}
                type="button"
                className={`${styles.tab} ${isActive ? styles.tabActive : ''}`}
                onClick={() => setActiveTab(tab.key)}
                aria-pressed={isActive}
              >
                {tab.label}
                <span className={styles.tabCount}>{count}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {isLoading ? (
        <p className={styles.loading}>Loading your sales...</p>
      ) : filteredOrders.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyText}>
            {activeTab === 'action_required'
              ? 'No orders requiring action.'
              : `No ${currentTabConfig.label.toLowerCase()} orders.`}
          </p>
        </div>
      ) : (
        <div className={styles.list}>
          {filteredOrders.map((order) => (
            <div key={order.id} className={styles.orderItem}>
              <div className={styles.orderRow}>
                <div className={styles.orderInfo}>
                  <div className={styles.orderThumb}>
                    {order.listing?.cover_photo_url ? (
                      <Image
                        src={order.listing.cover_photo_url}
                        alt={order.listing?.title ?? 'Order item'}
                        fill
                        sizes="60px"
                        style={{ objectFit: 'cover' }}
                      />
                    ) : (
                      <div className={styles.placeholder} aria-hidden="true" />
                    )}
                  </div>
                  <div className={styles.orderDetails}>
                    <p className={styles.orderTitle}>{order.listing?.title ?? 'Item'}</p>
                    <p className={styles.orderMeta}>
                      {order.buyer?.first_name ?? 'Guest'} {order.buyer?.last_name ?? ''}
                      <span className={styles.dot} aria-hidden="true">
                        ·
                      </span>
                      {formatPriceExact(order.amount_cents)}
                    </p>
                  </div>
                </div>
                <div className={styles.orderActions}>
                  <Pill color={STATUS_PILL_MAP[order.status as OrderStatus] ?? 'default'}>
                    {STATUS_LABELS[order.status as OrderStatus] ?? order.status}
                  </Pill>
                  {/* A pickup order never ships: the seller hands it over, arranged by message. */}
                  {order.status === 'paid' && order.fulfillment_method === 'pickup' && (
                    <>
                      <Link
                        href="/dashboard/messages"
                        className={`${styles.shipBtn} ${styles.shipBtnSecondary}`}
                        aria-label={`Arrange pickup for ${order.listing?.title ?? 'this order'} by message`}
                      >
                        Arrange pickup
                      </Link>
                      <button
                        type="button"
                        className={styles.shipBtn}
                        onClick={() => setPickupOrderId(order.id)}
                        aria-busy={markPickedUp.isPending && markPickedUp.variables === order.id}
                        aria-label={`Mark ${order.listing?.title ?? 'this order'} as picked up`}
                      >
                        Mark as picked up
                      </button>
                    </>
                  )}
                  {order.status === 'paid' && order.fulfillment_method !== 'pickup' && (
                    <button
                      type="button"
                      className={styles.shipBtn}
                      onClick={() => setShipOrderId(order.id)}
                    >
                      Ship
                    </button>
                  )}
                </div>
              </div>
              {order.status === 'disputed' && (
                <OrderReviewNotice
                  role="seller"
                  dispute={order.disputes?.find((d) => d.status === 'open') ?? null}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {pickupError && (
        <p className={styles.actionError} role="alert">
          {pickupError}
        </p>
      )}

      <ConfirmationDialog
        isOpen={pickupOrderId !== null}
        onClose={() => setPickupOrderId(null)}
        onConfirm={() => {
          if (pickupOrderId) markPickedUp.mutate(pickupOrderId);
          setPickupOrderId(null);
        }}
        title="Mark as picked up?"
        message="Confirm the buyer has collected it. They get 3 days to check it over, then your payment is released."
        confirmLabel="Mark as picked up"
      />

      {shipOrderId && (
        <ShipModal isOpen onClose={() => setShipOrderId(null)} orderId={shipOrderId} />
      )}
    </div>
  );
}
