'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { HiCheckCircle, HiOutlineClock, HiXCircle } from 'react-icons/hi';
import Container from '@/components/layout/container';
import InlineBanner from '@/components/indicators/inline-banner';
import BuyerProtection from '@/components/indicators/buyer-protection';
import buttonStyles from '@/components/controls/button/button.module.scss';
import { useAuth } from '@/features/auth/context';
import { formatPriceExact } from '@/features/shared/utils/format';
import { useCheckoutStatus } from '@/features/checkout/hooks/use-checkout';
import {
  confirmationLead,
  confirmationNextStep,
} from '@/features/checkout/utils/confirmation-copy';
import MetaLine from '@/components/indicators/meta-line';
import styles from './checkout-complete.module.scss';

const MAX_POLLS = 30;

const primaryLink = `${buttonStyles.base} ${buttonStyles.primary} ${buttonStyles.md}`;
const secondaryLink = `${buttonStyles.base} ${buttonStyles.ghost} ${buttonStyles.md}`;

/**
 * `/checkout/complete?checkout=<id>` — where a paid checkout lands, both after an in-page card
 * confirmation and after Stripe's 3D Secure redirect (which appends `redirect_status`).
 *
 * Orders are created by the webhook, not by this page, so it polls until they exist before linking
 * to them. Once they do, the purchased lines are already gone from the cart (the webhook removed
 * them); the cart queries are invalidated so the badge agrees.
 */
export default function CheckoutComplete() {
  const searchParams = useSearchParams();
  const checkoutId = searchParams.get('checkout');
  const redirectStatus = searchParams.get('redirect_status');
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const status = useCheckoutStatus(redirectStatus === 'failed' ? null : checkoutId, MAX_POLLS);
  const data = status.data;
  const done = data?.status === 'completed';
  const failed =
    redirectStatus === 'failed' ||
    data?.paymentStatus === 'requires_payment_method' ||
    data?.paymentStatus === 'canceled';
  // The hook stops polling after MAX_POLLS responses; the query's own count says when it has.
  const polls = queryClient.getQueryState(['checkout-status', checkoutId])?.dataUpdateCount ?? 0;
  const gaveUp = !done && !failed && polls >= MAX_POLLS;

  const cleared = useRef(false);
  useEffect(() => {
    if (!done || cleared.current) return;
    cleared.current = true;
    queryClient.invalidateQueries({ queryKey: ['cart', user?.id] });
    queryClient.invalidateQueries({ queryKey: ['cart-count', user?.id] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    queryClient.invalidateQueries({ queryKey: ['checkout', user?.id] });
    // An offer the order used now reads "Bought at", and the listing may be sold.
    queryClient.invalidateQueries({ queryKey: ['messages'] });
  }, [done, queryClient, user?.id]);

  if (!checkoutId || status.isError) {
    return (
      <Container className={styles.page}>
        <div className={styles.panel}>
          <h1 className={styles.title}>Nothing to confirm here</h1>
          <p className={styles.lead}>
            We couldn’t find that checkout. If you paid, your orders are in your account.
          </p>
          <div className={styles.actions}>
            <Link href="/dashboard/orders" className={primaryLink}>
              Your orders
            </Link>
          </div>
        </div>
      </Container>
    );
  }

  if (failed) {
    return (
      <Container className={styles.page}>
        <div className={styles.panel}>
          <HiXCircle className={`${styles.mark} ${styles.markError}`} aria-hidden="true" />
          <h1 className={styles.title}>Your payment didn’t go through</h1>
          <p className={styles.lead}>
            The bank didn’t approve it, or the check was canceled. Nothing was charged. If your hold
            is still running, try again with the same card or another one.
          </p>
          <div className={styles.actions}>
            <Link href="/checkout?step=pay" className={primaryLink}>
              Try again
            </Link>
            <Link href="/cart" className={secondaryLink}>
              Back to cart
            </Link>
          </div>
        </div>
      </Container>
    );
  }

  // Paid, but the payment could not become orders (a mismatch we will not guess about) and went
  // back in full. Terminal: the shopper starts again from the cart.
  if (data?.status === 'refunded') {
    return (
      <Container className={styles.page}>
        <div className={styles.panel}>
          <HiXCircle className={`${styles.mark} ${styles.markError}`} aria-hidden="true" />
          <h1 className={styles.title}>We couldn’t complete this order</h1>
          <p className={styles.lead}>
            Something didn’t add up when your payment came through, so we refunded it in full and
            placed no orders. Refunds take 5–10 business days to show. Your cart is ready when you
            want to try again.
          </p>
          <div className={styles.actions}>
            <Link href="/cart" className={primaryLink}>
              Back to cart
            </Link>
            <Link href="/search" className={secondaryLink}>
              Keep browsing
            </Link>
          </div>
        </div>
      </Container>
    );
  }

  if (!done) {
    return (
      <Container className={styles.page}>
        <div className={styles.panel} role="status" aria-live="polite">
          <HiOutlineClock className={`${styles.mark} ${styles.markPending}`} aria-hidden="true" />
          <h1 className={styles.title}>
            {gaveUp ? 'Payment received' : 'Confirming your payment…'}
          </h1>
          <p className={styles.lead}>
            {gaveUp
              ? 'Your orders are taking longer than usual to appear. They’ll show up in your orders shortly — there’s no need to pay again.'
              : 'This takes a few seconds. Please keep this page open.'}
          </p>
          {gaveUp && (
            <div className={styles.actions}>
              <Link href="/dashboard/orders" className={primaryLink}>
                Your orders
              </Link>
            </div>
          )}
        </div>
      </Container>
    );
  }

  const orders = data.orders;
  const refunded = data.refundedLines;
  const address = orders.some((order) => order.fulfillmentMethod !== 'pickup')
    ? data.shippingAddress
    : null;

  return (
    <Container className={styles.page}>
      <div className={styles.panel}>
        <HiCheckCircle className={`${styles.mark} ${styles.markSuccess}`} aria-hidden="true" />
        <h1 className={styles.title}>
          {orders.length > 0 ? 'Order placed' : 'Your payment was refunded'}
        </h1>
        {orders.length > 0 && (
          <p className={styles.lead}>{confirmationLead(data.chargedCents ?? data.totalCents)}</p>
        )}

        {orders.length > 0 && (
          <ul className={styles.orders} aria-label="Your new orders">
            {orders.map((order) => (
              <li key={order.id} className={styles.order}>
                <span className={styles.orderThumb}>
                  {order.coverPhotoUrl ? (
                    <Image
                      src={order.coverPhotoUrl}
                      alt=""
                      fill
                      sizes="64px"
                      style={{ objectFit: 'cover' }}
                    />
                  ) : null}
                </span>
                <div className={styles.orderBody}>
                  <div className={styles.orderHead}>
                    <Link
                      href={`/dashboard/orders?orderId=${order.id}`}
                      className={styles.orderLink}
                    >
                      {order.title}
                    </Link>
                    {order.amountCents !== undefined && (
                      <span className={styles.orderPrice}>
                        {formatPriceExact(order.amountCents)}
                      </span>
                    )}
                  </div>
                  {order.sellerName && (
                    <MetaLine
                      className={styles.orderMeta}
                      parts={[
                        <>
                          From{' '}
                          {order.sellerHref ? (
                            <Link href={order.sellerHref} className={styles.sellerLink}>
                              {order.sellerName}
                            </Link>
                          ) : (
                            order.sellerName
                          )}
                        </>,
                        order.quantity && order.quantity > 1 ? `Qty ${order.quantity}` : null,
                      ]}
                    />
                  )}
                  <p className={styles.orderNext}>{confirmationNextStep(order)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}

        {address && (
          <section className={styles.shipTo} aria-labelledby="confirmation-ship-to">
            <h2 id="confirmation-ship-to" className={styles.shipToTitle}>
              Shipping to
            </h2>
            <address className={styles.address}>
              <span>{address.name}</span>
              <span>
                {address.line1}
                {address.line2 ? `, ${address.line2}` : ''}
              </span>
              <span>
                {address.city}, {address.state} {address.zip}
              </span>
              {address.phone && <span>{address.phone}</span>}
            </address>
          </section>
        )}

        {refunded.length > 0 && (
          <InlineBanner
            variant="info"
            announce="none"
            title={
              refunded.length === 1
                ? `${refunded[0].title} sold before your payment finished`
                : `${refunded.length} items sold before your payment finished`
            }
            description={`We refunded ${formatPriceExact(
              refunded.reduce((sum, line) => sum + line.amountCents, 0),
            )} to your card. Refunds take 5–10 business days to show.`}
          />
        )}

        <div className={styles.actions}>
          <Link href="/dashboard/orders" className={primaryLink}>
            View your orders
          </Link>
          <Link href="/search" className={secondaryLink}>
            Keep browsing
          </Link>
        </div>
      </div>

      {orders.length > 0 && (
        <div className={styles.protection}>
          <BuyerProtection />
        </div>
      )}
    </Container>
  );
}
