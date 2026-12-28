'use client';

import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useOrders } from '@/features/orders/hooks/use-orders';
import OrderCard from '@/features/orders/components/order-card';
import OrderCardSkeleton from '@/features/orders/components/order-card-skeleton';
import OrderDetailPanel from '@/features/orders/components/order-detail-panel';
import SlidePanel from '@/components/layout/slide-panel';
import EmptyState from '@/components/layout/empty-state';
import { OrdersDoodle } from '@/components/media/doodle/orders';
import Button from '@/components/controls/button';
import ErrorState from '@/components/indicators/error-state';
import Skeleton, { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import styles from './orders-page.module.scss';

export default function OrdersPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { data: orders = [], isLoading, isError, refetch } = useOrders();

  const selectedOrderId = searchParams.get('orderId') ?? undefined;
  const selectedOrder = orders.find((o) => o.id === selectedOrderId);

  const isOrderSelected = !!selectedOrderId;
  const isDetailLoading = isOrderSelected && isLoading;
  const isOrderNotFound = isOrderSelected && !isLoading && !selectedOrder;

  function handleSelectOrder(orderId: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('orderId', orderId);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function handleClose() {
    router.push(pathname, { scroll: false });
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Your Orders</h1>

      <div className={styles.listColumn}>
        {isError ? (
          <ErrorState
            variant="banner"
            message="Couldn’t load your orders"
            action={{ label: 'Try Again', onClick: () => refetch() }}
          />
        ) : isLoading ? (
          <div role="status" aria-live="polite">
            <span className="sr-only">Loading your orders</span>
            <OrderCardSkeleton count={4} />
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            icon={<OrdersDoodle />}
            message="Nothing Bought Yet"
            description="Orders live here once you buy something — with the tracking, and the payment held until the gear is in your hands."
            ctaLabel="Browse Gear"
            ctaHref="/search"
          />
        ) : (
          orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              isSelected={order.id === selectedOrderId}
              onSelect={() => handleSelectOrder(order.id)}
            />
          ))
        )}
      </div>

      {/* No detail column at all when there are no orders. It used to render a panel reading
          "Select an order to view details" beside an empty state explaining that there are no
          orders — an instruction to pick from nothing. */}
      <div className={styles.detailColumn} hidden={!isLoading && !isError && orders.length === 0}>
        <SlidePanel isOpen={isOrderSelected} onClose={handleClose} ariaLabel="Order Details">
          {isDetailLoading ? (
            <SkeletonGroup label="Loading the order" className={styles.detailLoading}>
              <Skeleton height="dimension-2xs" radius="lg" />
              <SkeletonText width="60%" size="lg" />
              <SkeletonText width="40%" />
              <Skeleton height="thumb-2xl" radius="lg" />
            </SkeletonGroup>
          ) : isOrderNotFound ? (
            <EmptyState
              compact
              message="That order isn’t one of yours, or it no longer exists."
              action={
                <Button variant="ghost" onClick={handleClose}>
                  Back to Orders
                </Button>
              }
            />
          ) : selectedOrder ? (
            <OrderDetailPanel order={selectedOrder} onClose={handleClose} />
          ) : null}
        </SlidePanel>
        {!isOrderSelected && (
          <EmptyState
            compact
            icon={<OrdersDoodle />}
            message="Pick an Order"
            description="Where it is, what happens next and what you paid show here."
          />
        )}
      </div>
    </div>
  );
}
