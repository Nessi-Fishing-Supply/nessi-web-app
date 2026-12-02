'use client';

import Image from 'next/image';
import Link from 'next/link';
import { HiOutlineLocationMarker, HiOutlineTruck } from 'react-icons/hi';
import BuyerProtection from '@/components/indicators/buyer-protection';
import { formatPriceExact } from '@/features/shared/utils/format';
import type {
  CheckoutLine,
  CheckoutSeller,
  CheckoutSellerGroup,
  CheckoutSummary,
} from '@/features/checkout/types/checkout';
import styles from './review-step.module.scss';

interface ReviewStepProps {
  checkout: CheckoutSummary;
  onChangeAddress: () => void;
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  return words
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
}

function SellerHead({ seller }: { seller: CheckoutSeller }) {
  const avatar = (
    <span className={styles.avatar} aria-hidden="true">
      {seller.avatarUrl ? (
        <Image src={seller.avatarUrl} alt="" width={32} height={32} sizes="32px" />
      ) : (
        initials(seller.name)
      )}
    </span>
  );
  return (
    <div className={styles.sellerHead}>
      {avatar}
      <span className={styles.sellerLabel}>
        <span className={styles.sellerFrom}>From</span>{' '}
        {seller.href ? (
          <Link href={seller.href} className={styles.sellerName}>
            {seller.name}
          </Link>
        ) : (
          <span className={styles.sellerName}>{seller.name}</span>
        )}
      </span>
    </div>
  );
}

/**
 * How the group's lines reach the buyer. A seller's shipped lines share one row with their
 * shipping; collected lines get a pickup row naming the city. The buyer chose per line in the
 * cart, and `CheckoutLine.fulfillmentMethod` is what the server priced.
 */
function DeliveryRows({ lines }: { lines: CheckoutLine[] }) {
  const shipped = lines.filter((line) => line.fulfillmentMethod !== 'pickup');
  const collected = lines.filter((line) => line.fulfillmentMethod === 'pickup');
  const shippingCents = shipped.reduce((sum, line) => sum + line.shippingCents, 0);
  const places = [...new Set(collected.map((line) => line.pickupLocation).filter(Boolean))];

  return (
    <>
      {shipped.length > 0 && (
        <div className={styles.delivery}>
          <HiOutlineTruck className={styles.deliveryIcon} aria-hidden="true" />
          <span className={styles.deliveryLabel}>Shipped by the seller</span>
          <span className={shippingCents === 0 ? styles.freeValue : styles.deliveryValue}>
            {shippingCents === 0 ? 'Free shipping' : formatPriceExact(shippingCents)}
          </span>
        </div>
      )}
      {collected.length > 0 && (
        <div className={styles.delivery}>
          <HiOutlineLocationMarker className={styles.deliveryIcon} aria-hidden="true" />
          <span className={styles.deliveryLabel}>
            {places.length > 0 ? `Local pickup in ${places.join(' / ')}` : 'Local pickup'}
            {shipped.length > 0 && collected.length < lines.length
              ? ` (${collected.length === 1 ? '1 item' : `${collected.length} items`})`
              : ''}
          </span>
          <span className={styles.freeValue}>{formatPriceExact(0)}</span>
        </div>
      )}
    </>
  );
}

function SellerGroup({ group }: { group: CheckoutSellerGroup }) {
  return (
    <section className={styles.group} aria-label={`Items from ${group.seller.name}`}>
      <SellerHead seller={group.seller} />
      <ul className={styles.lines}>
        {group.lines.map((line) => (
          <li key={line.listingId} className={styles.line}>
            <span className={styles.thumb}>
              {line.coverPhotoUrl && (
                <Image
                  src={line.coverPhotoUrl}
                  alt=""
                  fill
                  sizes="64px"
                  style={{ objectFit: 'cover' }}
                />
              )}
            </span>
            <span className={styles.lineBody}>
              <Link href={`/listing/${line.listingId}`} className={styles.lineTitle}>
                {line.title}
              </Link>
              <span className={styles.lineMeta}>
                {line.quantity > 1
                  ? `${line.quantity} × ${formatPriceExact(line.unitPriceCents)}`
                  : 'Qty 1'}
              </span>
              {line.agreedPriceCents != null ? (
                <span className={styles.priceChanged}>
                  Your accepted offer: {formatPriceExact(line.agreedPriceCents)}
                </span>
              ) : (
                line.priceAtAddCents !== line.unitPriceCents && (
                  <span className={styles.priceChanged}>
                    Price changed from {formatPriceExact(line.priceAtAddCents)} since you added it
                  </span>
                )
              )}
            </span>
            <span className={styles.linePrice}>{formatPriceExact(line.subtotalCents)}</span>
          </li>
        ))}
      </ul>
      <DeliveryRows lines={group.lines} />
    </section>
  );
}

/** Step 2 — what you are buying, from whom, delivered where, for how much. */
export default function ReviewStep({ checkout, onChangeAddress }: ReviewStepProps) {
  const address = checkout.shippingAddress;
  const sellerCount = checkout.groups.length;
  const hasPickup = checkout.lines.some((line) => line.fulfillmentMethod === 'pickup');

  return (
    <div className={styles.review}>
      {address && (
        <section className={styles.shipTo} aria-labelledby="checkout-ship-to">
          <div className={styles.shipToHead}>
            <h2 id="checkout-ship-to" className={styles.blockTitle}>
              Shipping to
            </h2>
            <button type="button" className={styles.changeButton} onClick={onChangeAddress}>
              Change<span className="sr-only"> shipping address</span>
            </button>
          </div>
          <address className={styles.address}>
            {address.name && <span className={styles.addressName}>{address.name}</span>}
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

      {hasPickup && (
        <section className={styles.shipTo} aria-labelledby="checkout-pickup">
          <h2 id="checkout-pickup" className={styles.blockTitle}>
            Local pickup
          </h2>
          <p className={styles.pickupNote}>
            After you pay, message the seller to agree a time and place. Your payment is held until
            you tell us you have it, the same as a shipped order.
          </p>
        </section>
      )}

      <div className={styles.groupsHead}>
        <h2 className={styles.blockTitle}>Your items</h2>
        {sellerCount > 1 && (
          <p className={styles.groupsNote}>
            {sellerCount} sellers{hasPickup ? '' : `, so ${sellerCount} parcels`}. One payment
            covers them all.
          </p>
        )}
      </div>

      <div className={styles.groups}>
        {checkout.groups.map((group) => (
          <SellerGroup key={group.seller.key} group={group} />
        ))}
      </div>

      <BuyerProtection />
    </div>
  );
}
