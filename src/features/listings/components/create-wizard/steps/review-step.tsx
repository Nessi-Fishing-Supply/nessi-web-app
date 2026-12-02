'use client';

import ListingCard from '@/features/listings/components/listing-card';
import { useWizardStore } from '@/features/listings/components/create-wizard/wizard-store-context';
import { getCategoryLabel } from '@/features/listings/constants/category';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import type { WizardPhoto } from '@/features/listings/stores/wizard-photo-store';
import { formatListingAttributes } from '@/features/listings/utils/listing-attributes';
import { pickupLocationLabel } from '@/features/listings/utils/fulfillment';
import type {
  ListingCategory,
  ListingCondition,
  ListingWithPhotos,
} from '@/features/listings/types/listing';
import { calculateFee, calculateNet, formatPriceExact } from '@/features/shared/utils/format';

import styles from './review-step.module.scss';

const MAX_DESCRIPTION_LENGTH = 300;

interface ReviewStepProps {
  photos: WizardPhoto[];
}

export default function ReviewStep({ photos }: ReviewStepProps) {
  const store = useWizardStore();
  const category = store.use.category();
  const condition = store.use.condition();
  const title = store.use.title();
  const description = store.use.description();
  const priceCents = store.use.priceCents();
  const shippingPreference = store.use.shippingPreference();
  const shippingPaidBy = store.use.shippingPaidBy();
  const weightOz = store.use.weightOz();
  const shippingPriceCents: number = store.use.shippingPriceCents() ?? 0;
  const localPickup: boolean = store.use.localPickup() ?? false;
  const locationCity: string = store.use.locationCity() ?? '';
  const locationState: string = store.use.locationState() ?? '';
  const attributes = store.use.attributes();

  const pickupOnly = shippingPreference === 'local_pickup';
  const offersPickup = pickupOnly || localPickup;
  const pickupPlace = pickupLocationLabel({
    location_city: locationCity,
    location_state: locationState,
  });
  const attributeRows = formatListingAttributes(category, attributes);

  const previewListing = {
    id: 'listing-preview',
    title: title || 'Untitled listing',
    price_cents: priceCents,
    condition: (condition ?? 'good') as ListingCondition,
    shipping_paid_by: pickupOnly ? null : shippingPaidBy,
    listing_photos: photos.map((p, position) => ({
      id: p.id,
      listing_id: 'listing-preview',
      image_url: p.previewUrl,
      thumbnail_url: p.previewUrl,
      position,
      created_at: '',
    })),
  } as unknown as ListingWithPhotos;

  const conditionTier = condition ? CONDITION_TIERS.find((t) => t.value === condition) : null;

  const feeCents = calculateFee(priceCents);
  const netCents = calculateNet(priceCents);

  const isDescriptionTruncated = description.length > MAX_DESCRIPTION_LENGTH;
  const displayDescription = isDescriptionTruncated
    ? `${description.slice(0, MAX_DESCRIPTION_LENGTH)}…`
    : description;

  return (
    <div className={styles.step}>
      <h2 className={styles.heading}>Review your listing</h2>

      {/* The card buyers will see in search and browse, built from what is in the wizard. It is a
          picture of the card, so nothing in it can be clicked or focused. */}
      <figure className={styles.preview}>
        <div className={styles.previewFrame} inert>
          <ListingCard listing={previewListing} />
        </div>
        <figcaption className={styles.previewCaption}>How buyers will see it</figcaption>
      </figure>

      <div className={styles.summary}>
        <h3 className={styles.summaryHeading}>Details</h3>

        <dl className={styles.detailList}>
          <div className={styles.detailRow}>
            <dt className={styles.detailLabel}>Photos</dt>
            <dd className={styles.detailValue}>{photos.length}</dd>
          </div>

          {category && (
            <div className={styles.detailRow}>
              <dt className={styles.detailLabel}>Category</dt>
              <dd className={styles.detailValue}>
                {getCategoryLabel(category as ListingCategory)}
              </dd>
            </div>
          )}

          {conditionTier && (
            <div className={styles.detailRow}>
              <dt className={styles.detailLabel}>Condition</dt>
              <dd className={styles.detailValue}>{conditionTier.label}</dd>
            </div>
          )}

          {attributeRows.map((row) => (
            <div key={row.key} className={styles.detailRow}>
              <dt className={styles.detailLabel}>{row.label}</dt>
              <dd className={styles.detailValue}>{row.value}</dd>
            </div>
          ))}

          {description && (
            <div className={styles.detailRow}>
              <dt className={styles.detailLabel}>Description</dt>
              <dd className={styles.detailValue}>
                {displayDescription}
                {isDescriptionTruncated && <span className={styles.truncated}> (truncated)</span>}
              </dd>
            </div>
          )}

          <div className={styles.detailRow}>
            <dt className={styles.detailLabel}>Shipping</dt>
            <dd className={styles.detailValue}>
              {pickupOnly
                ? 'Local pickup only'
                : offersPickup
                  ? "I'll ship, or local pickup"
                  : "I'll ship"}
            </dd>
          </div>

          {offersPickup && (
            <div className={styles.detailRow}>
              <dt className={styles.detailLabel}>Pickup area</dt>
              <dd className={styles.detailValue}>{pickupPlace ?? 'Not set'}</dd>
            </div>
          )}

          {shippingPreference === 'ship' && (
            <>
              {weightOz > 0 && (
                <div className={styles.detailRow}>
                  <dt className={styles.detailLabel}>Weight</dt>
                  <dd className={styles.detailValue}>{weightOz} oz</dd>
                </div>
              )}

              {shippingPaidBy && (
                <div className={styles.detailRow}>
                  <dt className={styles.detailLabel}>Shipping paid by</dt>
                  <dd className={styles.detailValue}>
                    {shippingPaidBy === 'buyer' ? 'Buyer' : 'Seller'}
                  </dd>
                </div>
              )}

              {shippingPaidBy === 'buyer' && shippingPriceCents > 0 && (
                <div className={styles.detailRow}>
                  <dt className={styles.detailLabel}>Shipping price</dt>
                  <dd className={styles.detailValue}>{formatPriceExact(shippingPriceCents)}</dd>
                </div>
              )}
            </>
          )}
        </dl>

        <div className={styles.feeBreakdown}>
          <h3 className={styles.summaryHeading}>Earnings</h3>
          <dl className={styles.feeList}>
            <div className={styles.feeRow}>
              <dt className={styles.feeLabel}>List price</dt>
              <dd className={styles.feeValue}>{formatPriceExact(priceCents)}</dd>
            </div>
            <div className={styles.feeRow}>
              <dt className={styles.feeLabel}>Nessi fee</dt>
              <dd className={styles.feeValue}>−{formatPriceExact(feeCents)}</dd>
            </div>
            <div className={`${styles.feeRow} ${styles.feeRowNet}`}>
              <dt className={styles.feeLabelNet}>You receive</dt>
              <dd className={styles.feeValueNet}>{formatPriceExact(netCents)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
