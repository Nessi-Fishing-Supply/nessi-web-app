'use client';

import { Suspense, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { HiOutlineCurrencyDollar } from 'react-icons/hi';

import Pill from '@/components/indicators/pill';
import SlidePanel from '@/components/layout/slide-panel';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import { useToast } from '@/components/indicators/toast/context';
import { useAuth } from '@/features/auth/context';
import { useMember } from '@/features/members/hooks/use-member';
import { useCreateThread } from '@/features/messaging/hooks/use-create-thread';
import { formatPriceExact } from '@/features/shared/utils/format';
import OrderReviewNotice from '@/features/orders/components/order-review-notice';
import ShipModal from '@/features/orders/components/ship-modal';
import SellerOrderPanel, { addressLines } from '@/features/orders/components/seller-order-panel';
import { useMarkPickedUp } from '@/features/orders/hooks/use-mark-picked-up';
import { useSellerOrders } from '@/features/orders/hooks/use-seller-orders';
import { VERIFICATION_WINDOW_DAYS } from '@/features/orders/utils/lifecycle';
import {
  SALES_TABS,
  SELLER_TONE_PILL,
  describeSellerOrder,
  firstSalesTabWithOrders,
  salesTabFor,
  sellerNetCents,
  toSellerOrderInput,
  type SalesTab,
} from '@/features/orders/utils/seller-order-status';
import type { OrderWithListing } from '@/features/orders/types/order';

import styles from './sales-page.module.scss';

type ShippingAddress = Parameters<typeof addressLines>[0];

function SalesPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { showToast } = useToast();
  const { user } = useAuth();
  const { data: member } = useMember(user?.id ?? '', !!user?.id);
  const payoutsReady = !!member?.is_stripe_connected;

  const [tabChoice, setTabChoice] = useState<SalesTab | null>(null);
  const [shipOrderId, setShipOrderId] = useState<string | null>(null);
  const [pickupOrderId, setPickupOrderId] = useState<string | null>(null);
  const [pickupError, setPickupError] = useState<string | null>(null);
  const markPickedUp = useMarkPickedUp({
    onSuccess: () => {
      setPickupError(null);
      showToast({
        type: 'success',
        message: 'Marked as picked up',
        description: `The buyer has ${VERIFICATION_WINDOW_DAYS} days to check it over.`,
      });
    },
    onError: (error) => setPickupError(error.message),
  });
  const messageBuyer = useCreateThread({
    onSuccess: (thread) => router.push(`/dashboard/messages/${thread.id}`),
    onError: () =>
      showToast({
        type: 'error',
        message: 'Couldn’t open the conversation',
        description: 'Please try again.',
      }),
  });

  // Fetch all seller orders once — filter client-side per tab for instant switching and accurate count badges.
  // Trade-off: loads all orders upfront. Acceptable for typical seller volumes (<500 orders).
  // If order volume grows significantly, switch to per-tab fetching with useSellerOrders(status).
  const { data: allOrders = [], isLoading } = useSellerOrders();

  const selectedOrderId = searchParams.get('orderId') ?? undefined;
  const selectedOrder = allOrders.find((o) => o.id === selectedOrderId);

  // A deep link (a notification, the hub) opens the order on the tab that holds it. Otherwise
  // the page opens on the first tab with something in it, never an empty "to do" beside a full
  // "shipped".
  const chosenTab = tabChoice ?? firstSalesTabWithOrders(allOrders);
  const activeTab =
    selectedOrder && !tabHolds(chosenTab, selectedOrder.status)
      ? salesTabFor(selectedOrder.status)
      : chosenTab;
  const currentTabConfig = SALES_TABS.find((t) => t.key === activeTab)!;
  const filteredOrders = allOrders.filter((o) => currentTabConfig.statuses.includes(o.status));

  function tabHolds(tab: SalesTab, status: string) {
    return SALES_TABS.find((t) => t.key === tab)!.statuses.includes(status);
  }

  function selectOrder(orderId: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('orderId', orderId);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function closeOrder() {
    router.push(pathname, { scroll: false });
  }

  function startMessage(order: OrderWithListing) {
    if (!order.buyer_id || !user) return;
    messageBuyer.mutate({
      type: 'direct',
      // Whoever is handling the sale (the seller, or shop staff) talks to the buyer.
      participantIds: [user.id, order.buyer_id],
      roles: ['initiator', 'recipient'],
    });
  }

  const shipOrder = allOrders.find((o) => o.id === shipOrderId);
  const shipAddress = shipOrder?.shipping_address as ShippingAddress | null | undefined;
  const isOrderNotFound = !!selectedOrderId && !isLoading && !selectedOrder;

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Sales</h1>

      <div className={styles.listColumn}>
        <nav className={styles.tabs} aria-label="Sales status filter">
          {SALES_TABS.map((tab) => {
            const count = allOrders.filter((o) => tab.statuses.includes(o.status)).length;
            const isActive = activeTab === tab.key;
            // Most sellers never have an order under review; the tab appears when one does.
            if (tab.key === 'under_review' && count === 0 && !isActive) return null;
            return (
              <button
                key={tab.key}
                type="button"
                className={`${styles.tab} ${isActive ? styles.tabActive : ''}`}
                onClick={() => setTabChoice(tab.key)}
                aria-pressed={isActive}
              >
                {tab.label}
                <span className={styles.tabCount}>{count}</span>
              </button>
            );
          })}
        </nav>

        {isLoading ? (
          <p className={styles.loading} role="status">
            Loading your sales…
          </p>
        ) : allOrders.length === 0 ? (
          <div className={styles.empty}>
            <HiOutlineCurrencyDollar className={styles.emptyIcon} aria-hidden="true" />
            <h2 className={styles.emptyHeading}>No sales yet</h2>
            <p className={styles.emptyText}>
              When something sells, it lands here with the buyer’s address and what to do next.
              Nessi holds the payment until the buyer has it.
            </p>
            <Link href="/dashboard/listings" className={styles.emptyCta}>
              Your listings
            </Link>
          </div>
        ) : filteredOrders.length === 0 ? (
          <p className={styles.emptyText}>
            {activeTab === 'action_required'
              ? 'Nothing to ship or hand over right now.'
              : `No ${currentTabConfig.label.toLowerCase()} orders.`}
          </p>
        ) : (
          <ul className={styles.list}>
            {filteredOrders.map((order) => {
              const view = describeSellerOrder(toSellerOrderInput(order), { payoutsReady });
              const title = order.listing?.title ?? 'Item';
              const buyer = order.buyer
                ? `${order.buyer.first_name} ${order.buyer.last_name}`
                : 'Former member';
              const isSelected = order.id === selectedOrderId;
              return (
                <li
                  key={order.id}
                  className={`${styles.orderItem} ${isSelected ? styles.orderItemSelected : ''}`}
                >
                  <button
                    type="button"
                    className={styles.orderRow}
                    onClick={() => selectOrder(order.id)}
                    aria-current={isSelected ? 'true' : undefined}
                  >
                    <span className={styles.orderThumb}>
                      {order.listing?.cover_photo_url ? (
                        <Image
                          src={order.listing.cover_photo_url}
                          alt=""
                          fill
                          sizes="60px"
                          style={{ objectFit: 'cover' }}
                        />
                      ) : (
                        <span className={styles.placeholder} aria-hidden="true" />
                      )}
                    </span>
                    <span className={styles.orderDetails}>
                      <span className={styles.orderTitle}>{title}</span>
                      <span className={styles.orderMeta}>
                        {buyer}
                        <span className={styles.dot} aria-hidden="true">
                          ·
                        </span>
                        You receive {formatPriceExact(sellerNetCents(order))}
                      </span>
                      <span className={styles.moneyLine}>{view.money.label}</span>
                    </span>
                    <span className={styles.orderPill}>
                      <Pill color={SELLER_TONE_PILL[view.tone]}>{view.label}</Pill>
                    </span>
                  </button>

                  {order.status === 'paid' && (
                    <div className={styles.orderActions}>
                      {order.fulfillment_method === 'pickup' ? (
                        <>
                          <button
                            type="button"
                            className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
                            onClick={() => startMessage(order)}
                            disabled={!order.buyer_id}
                            aria-busy={messageBuyer.isPending}
                            aria-label={`Arrange pickup for ${title} with ${buyer} by message`}
                          >
                            Arrange pickup
                          </button>
                          <button
                            type="button"
                            className={styles.actionBtn}
                            onClick={() => setPickupOrderId(order.id)}
                            aria-busy={
                              markPickedUp.isPending && markPickedUp.variables === order.id
                            }
                            aria-label={`Mark ${title} as picked up`}
                          >
                            Mark as picked up
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => setShipOrderId(order.id)}
                          aria-label={`Ship ${title} to ${buyer}`}
                        >
                          Ship
                        </button>
                      )}
                    </div>
                  )}

                  {order.status === 'disputed' && (
                    <OrderReviewNotice
                      role="seller"
                      dispute={order.disputes?.find((d) => d.status === 'open') ?? null}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {pickupError && (
          <p className={styles.actionError} role="alert">
            {pickupError}
          </p>
        )}
      </div>

      <div className={styles.detailColumn} hidden={!isLoading && allOrders.length === 0}>
        <SlidePanel isOpen={!!selectedOrderId} onClose={closeOrder} ariaLabel="Sale details">
          {isOrderNotFound ? (
            <div className={styles.notFound}>
              <p className={styles.emptyText}>
                That sale isn’t one of yours, or it no longer exists.
              </p>
              <button type="button" className={styles.clearBtn} onClick={closeOrder}>
                Back to sales
              </button>
            </div>
          ) : selectedOrder ? (
            <SellerOrderPanel
              order={selectedOrder}
              payoutsReady={payoutsReady}
              onClose={closeOrder}
              onShip={() => setShipOrderId(selectedOrder.id)}
              onMarkPickedUp={() => setPickupOrderId(selectedOrder.id)}
              markPickedUpPending={
                markPickedUp.isPending && markPickedUp.variables === selectedOrder.id
              }
            />
          ) : null}
        </SlidePanel>
        {!selectedOrderId && (
          <div className={styles.detailPlaceholder}>
            <p>Choose a sale to see the address, the money and what to do next.</p>
          </div>
        )}
      </div>

      <ConfirmationDialog
        isOpen={pickupOrderId !== null}
        onClose={() => setPickupOrderId(null)}
        onConfirm={() => {
          if (pickupOrderId) markPickedUp.mutate(pickupOrderId);
          setPickupOrderId(null);
        }}
        title="Mark as picked up?"
        message={`Confirm the buyer has collected it. They get ${VERIFICATION_WINDOW_DAYS} days to check it over, then your money is released from the hold.`}
        confirmLabel="Mark as picked up"
      />

      {shipOrderId && (
        <ShipModal
          isOpen
          onClose={() => setShipOrderId(null)}
          orderId={shipOrderId}
          addressLines={shipAddress ? addressLines(shipAddress) : []}
          buyerName={shipOrder?.buyer ? shipOrder.buyer.first_name : null}
        />
      )}
    </div>
  );
}

export default function SalesPage() {
  return (
    <Suspense>
      <SalesPageContent />
    </Suspense>
  );
}
