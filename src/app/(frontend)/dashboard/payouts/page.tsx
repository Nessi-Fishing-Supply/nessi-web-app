'use client';

import Link from 'next/link';
import { HiOutlineClock } from 'react-icons/hi';
import ErrorState from '@/components/indicators/error-state';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import KpiStatTile from '@/features/dashboard/components/kpi-stat-tile';
import AvailableBalance from '@/features/orders/components/available-balance';
import PayoutHistory from '@/features/orders/components/payout-history';
import { useSellerEarnings } from '@/features/orders/hooks/use-seller-earnings';
import { formatPriceExact } from '@/features/shared/utils/format';
import { describeSellerWork } from '@/features/orders/utils/seller-order-status';
import type { EarningsBucketResponse } from '@/features/orders/types/payout';
import MetaLine from '@/components/indicators/meta-line';
import styles from './payouts-page.module.scss';
import { formatDate } from '@/features/shared/utils/dates';

function shortDate(iso: string): string {
  return formatDate(iso, { style: 'short' });
}

function OrderList({
  id,
  title,
  lead,
  bucket,
}: {
  id: string;
  title: string;
  lead: string;
  bucket: EarningsBucketResponse;
}) {
  if (bucket.orders.length === 0) return null;
  return (
    <section className={styles.section} aria-labelledby={id}>
      <div className={styles.sectionHeader}>
        <h2 id={id} className={styles.sectionTitle}>
          {title}
        </h2>
        <span className={styles.sectionTotal}>{formatPriceExact(bucket.cents)}</span>
      </div>
      <p className={styles.sectionLead}>{lead}</p>
      <ul className={styles.orderList}>
        {bucket.orders.map((order) => (
          <li key={order.id}>
            <Link href={`/dashboard/sales?orderId=${order.id}`} className={styles.orderRow}>
              <span className={styles.orderText}>
                <span className={styles.orderTitle}>{order.title}</span>
                <MetaLine
                  as="span"
                  className={styles.orderMeta}
                  parts={[order.buyerName ?? 'Former member', order.moneyLabel]}
                />
              </span>
              <span className={styles.orderAmount}>{formatPriceExact(order.netCents)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Where the seller's money is. The figures come from orders (`/api/stripe/earnings`), so they are
 * right with no payment processor and before the seller has connected payouts. Only a live,
 * connected Stripe account adds the real balance and its transfer history.
 */
export default function PayoutsPage() {
  const { data, isLoading, isError, refetch } = useSellerEarnings();

  if (isLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.heading}>Payouts</h1>
        <SkeletonGroup className={styles.tiles} label="Loading your payouts">
          <Skeleton height="thumb-xl" radius="sm" />
          <Skeleton height="thumb-xl" radius="sm" />
          <Skeleton height="thumb-xl" radius="sm" />
        </SkeletonGroup>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className={styles.page}>
        <h1 className={styles.heading}>Payouts</h1>
        <ErrorState
          variant="banner"
          message="Couldn’t load your payouts"
          action={{ label: 'Try again', onClick: () => void refetch() }}
        />
      </div>
    );
  }

  const { held, releasing, review, released, payoutsReady, mode } = data;
  const releasedLabel = payoutsReady ? 'Paid out' : 'Released, waiting for payouts';
  // What each sale in progress waits on, by its method and stage: "1 waiting for you to ship".
  const workLine = data.work ? describeSellerWork(data.work) : '';
  const hasSales =
    held.orders.length + releasing.orders.length + review.orders.length + released.orders.length >
    0;

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Payouts</h1>

      {!payoutsReady && (
        <section className={styles.notice} aria-labelledby="payouts-not-connected">
          <HiOutlineClock className={styles.noticeIcon} aria-hidden="true" />
          <div className={styles.noticeBody}>
            <h2 id="payouts-not-connected" className={styles.noticeTitle}>
              Payouts aren’t connected yet
            </h2>
            <p className={styles.noticeText}>
              You can keep selling. Nessi holds each sale’s money until the buyer confirms, then
              keeps it for you. Setting up payouts is coming soon, and everything waiting here is
              paid out once it is.
            </p>
          </div>
        </section>
      )}

      <div className={styles.tiles}>
        <KpiStatTile label="Held for buyers" value={formatPriceExact(held.cents)} />
        <KpiStatTile label="Releasing" value={formatPriceExact(releasing.cents)} />
        <KpiStatTile label={releasedLabel} value={formatPriceExact(released.cents)} />
        {review.orders.length > 0 && (
          <KpiStatTile label="Under review" value={formatPriceExact(review.cents)} />
        )}
      </div>
      <p className={styles.tilesNote}>
        Amounts are what you receive, after Nessi’s fee.
        {workLine ? ` ${workLine.charAt(0).toUpperCase()}${workLine.slice(1)}.` : ''}
      </p>

      {!hasSales && (
        <p className={styles.sectionLead}>
          No sales yet. When something sells, you’ll see here where its money is at every step.
        </p>
      )}

      <OrderList
        id="payouts-held"
        title="Held for buyers"
        lead="Held until the buyer confirms it arrived as described, or their check period ends."
        bucket={held}
      />
      <OrderList
        id="payouts-releasing"
        title="Releasing"
        lead="The check period has ended or the buyer confirmed. These are on their way to you."
        bucket={releasing}
      />
      <OrderList
        id="payouts-review"
        title="Under review"
        lead="A buyer reported a problem. We review it and email you."
        bucket={review}
      />
      <OrderList
        id="payouts-released"
        title={releasedLabel}
        lead={
          payoutsReady
            ? 'Released from the hold and paid out to your account.'
            : 'Released from the hold. Nessi keeps it for you until payouts are set up.'
        }
        bucket={released}
      />

      {mode === 'live' && payoutsReady && (
        <>
          <AvailableBalance />
          <PayoutHistory />
        </>
      )}

      {mode === 'test' && data.transfers.length > 0 && (
        <section className={styles.section} aria-labelledby="payouts-test-transfers">
          <h2 id="payouts-test-transfers" className={styles.sectionTitle}>
            Recorded test transfers
          </h2>
          <p className={styles.sectionLead}>
            Test payments are on, so releases are recorded here instead of sent.
          </p>
          <ul className={styles.orderList}>
            {data.transfers.map((t) => (
              <li key={t.id} className={styles.orderRow}>
                <span className={styles.orderText}>
                  <span className={styles.orderTitle}>{t.id}</span>
                  <span className={styles.orderMeta}>{shortDate(t.createdAt)}</span>
                </span>
                <span className={styles.orderAmount}>{formatPriceExact(t.netAmount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
