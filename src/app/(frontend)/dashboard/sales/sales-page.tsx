'use client';

import { Suspense, useState } from 'react';
import dynamic from 'next/dynamic';
import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { coverFocus } from '@/features/listings/utils/photo-focus';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import Pill from '@/components/indicators/pill';
import SlidePanel from '@/components/layout/slide-panel';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import { useToast } from '@/components/indicators/toast/context';
import { useAuth } from '@/features/auth/context';
import { useMember } from '@/features/members/hooks/use-member';
import { useCreateThread } from '@/features/messaging/hooks/use-create-thread';
import { formatPriceExact, formatCount } from '@/features/shared/utils/format';
import OrderReviewNotice from '@/features/orders/components/order-review-notice';
import SellerOrderPanel, { addressLines } from '@/features/orders/components/seller-order-panel';
import { useMarkPickedUp } from '@/features/orders/hooks/use-mark-picked-up';
import { useSellerOrders } from '@/features/orders/hooks/use-seller-orders';
import { useDeferredMount } from '@/features/shell/hooks/use-deferred-mount';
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

import MetaLine from '@/components/indicators/meta-line';
import Button from '@/components/controls/button';
import ErrorState from '@/components/indicators/error-state';
import { SalesDoodle } from '@/components/media/doodle/sales';
import { SkeletonGroup } from '@/components/indicators/skeleton';
import EmptyState from '@/components/layout/empty-state';
import OrderCardSkeleton from '@/features/orders/components/order-card-skeleton';
import styles from './sales-page.module.scss';
import { memberDisplayName } from '@/features/members/utils/format-name';

type ShippingAddress = Parameters<typeof addressLines>[0];

// Opens from "Mark as shipped" and is closed on every first paint. Its form controls bring the
// form library with them (about 14 KB gzip that nothing else on this page uses), so its code is
// split out of the page's first load and mounted closed once the browser is idle, or at once
// when opened first.
const ShipModal = dynamic(() => import('@/features/orders/components/ship-modal'), {
  ssr: false,
});

function SalesPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { showToast } = useToast();
  const { user } = useAuth();
  const { data: member } = useMember(user?.id ?? '', !!user?.id);
  const payoutsReady = !!member?.is_stripe_connected;

  const [tabChoice, setTabChoice] = useState<SalesTab | null>(null);
  // The ship dialog stays mounted so it can slide in and out; the id outlives the close so the
  // address does not vanish while it leaves.
  const [shipOrderId, setShipOrderId] = useState<string | null>(null);
  const [shipOpen, setShipOpen] = useState(false);
  const shipMounted = useDeferredMount(shipOpen);
  const openShip = (orderId: string) => {
    setShipOrderId(orderId);
    setShipOpen(true);
  };
  const [pickupOrderId, setPickupOrderId] = useState<string | null>(null);
  const [pickupError, setPickupError] = useState<string | null>(null);
  const markPickedUp = useMarkPickedUp({
    onSuccess: () => {
      setPickupError(null);
      showToast({
        type: 'success',
        message: 'Marked as Picked Up',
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
        description: 'Try again.',
      }),
  });

  // Fetch all seller orders once — filter client-side per tab for instant switching and accurate count badges.
  // Trade-off: loads all orders upfront. Acceptable for typical seller volumes (<500 orders).
  // If order volume grows significantly, switch to per-tab fetching with useSellerOrders(status).
  const { data: allOrders = [], isLoading, isError, refetch } = useSellerOrders();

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
    // Whoever is handling the sale talks to the buyer, as the shop for a shop sale; the server
    // decides from the order.
    messageBuyer.mutate({ orderId: order.id });
  }

  const shipOrder = allOrders.find((o) => o.id === shipOrderId);
  const shipAddress = shipOrder?.shipping_address as ShippingAddress | null | undefined;
  const isOrderNotFound = !!selectedOrderId && !isLoading && !selectedOrder;

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Sales</h1>

      <div className={styles.listColumn}>
        <nav className={styles.tabs} aria-label="Sales Status Filter">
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
                <Pill className={styles.tabCount}>{formatCount(count)}</Pill>
              </button>
            );
          })}
        </nav>

        {isError ? (
          <ErrorState
            variant="banner"
            message="Couldn’t load your sales"
            action={{ label: 'Try Again', onClick: () => refetch() }}
          />
        ) : isLoading ? (
          <SkeletonGroup label="Loading your sales" className={styles.list}>
            <OrderCardSkeleton count={4} />
          </SkeletonGroup>
        ) : allOrders.length === 0 ? (
          <EmptyState
            icon={<SalesDoodle />}
            message="No Sales Yet"
            description="When something sells, it lands here with the buyer’s address and what to do next. Nessi holds the payment until the buyer has it."
            ctaLabel="Your Listings"
            ctaHref="/dashboard/listings"
          />
        ) : filteredOrders.length === 0 ? (
          <p className={styles.emptyText}>{currentTabConfig.empty}</p>
        ) : (
          <ul className={styles.list}>
            {filteredOrders.map((order) => {
              const view = describeSellerOrder(toSellerOrderInput(order), { payoutsReady });
              const title = order.listing?.title ?? 'Item';
              const buyer = memberDisplayName(order.buyer);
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
                        <Photo
                          {...listingThumbnail(order.listing.cover_photo_url)!}
                          focus={coverFocus(order.listing)}
                          alt=""
                          fill
                          sizes="64px"
                          style={{ objectFit: 'cover' }}
                        />
                      ) : (
                        <span className={styles.placeholder} aria-hidden="true" />
                      )}
                    </span>
                    <span className={styles.orderDetails}>
                      <span className={styles.orderTitle}>{title}</span>
                      <MetaLine
                        as="span"
                        className={styles.orderMeta}
                        parts={[buyer, `You receive ${formatPriceExact(sellerNetCents(order))}`]}
                      />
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
                          <Button
                            variant="secondary"
                            outline
                            size="sm"
                            onClick={() => startMessage(order)}
                            disabled={!order.buyer_id}
                            loading={messageBuyer.isPending}
                            ariaLabel={`Arrange pickup for ${title} with ${buyer} by message`}
                          >
                            Arrange Pickup
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setPickupOrderId(order.id)}
                            loading={markPickedUp.isPending && markPickedUp.variables === order.id}
                            ariaLabel={`Mark ${title} as picked up`}
                          >
                            Mark as Picked Up
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => openShip(order.id)}
                          ariaLabel={`Ship ${title} to ${buyer}`}
                        >
                          Ship
                        </Button>
                      )}
                    </div>
                  )}

                  {order.status === 'disputed' && (
                    <div className={styles.orderNotice}>
                      <OrderReviewNotice
                        role="seller"
                        dispute={order.disputes?.find((d) => d.status === 'open') ?? null}
                      />
                    </div>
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

      <div
        className={styles.detailColumn}
        hidden={!isLoading && !isError && allOrders.length === 0}
      >
        <SlidePanel isOpen={!!selectedOrderId} onClose={closeOrder} ariaLabel="Sale Details">
          {isOrderNotFound ? (
            <EmptyState
              compact
              message="That sale isn’t one of yours, or it no longer exists."
              action={
                <Button variant="ghost" onClick={closeOrder}>
                  Back to Sales
                </Button>
              }
            />
          ) : selectedOrder ? (
            <SellerOrderPanel
              order={selectedOrder}
              payoutsReady={payoutsReady}
              onClose={closeOrder}
              onShip={() => openShip(selectedOrder.id)}
              onMarkPickedUp={() => setPickupOrderId(selectedOrder.id)}
              markPickedUpPending={
                markPickedUp.isPending && markPickedUp.variables === selectedOrder.id
              }
            />
          ) : null}
        </SlidePanel>
        {!selectedOrderId && (
          <EmptyState
            compact
            icon={<SalesDoodle />}
            message="Pick a Sale"
            description="The address, your money and what to do next show here."
          />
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
        confirmLabel="Mark as Picked Up"
      />

      {shipMounted ? (
        <ShipModal
          isOpen={shipOpen}
          onClose={() => setShipOpen(false)}
          orderId={shipOrderId}
          addressLines={shipAddress ? addressLines(shipAddress) : []}
          buyerName={shipOrder?.buyer ? shipOrder.buyer.first_name : null}
        />
      ) : null}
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
