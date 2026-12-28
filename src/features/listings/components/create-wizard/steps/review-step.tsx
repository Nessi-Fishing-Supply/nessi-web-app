'use client';

import ListingCard from '@/features/listings/components/listing-card';
import { useWizardStore } from '@/features/listings/components/create-wizard/wizard-store-context';
import { getCategoryLabel } from '@/features/listings/constants/category';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import {
  wizardPhotoPreviewUrl,
  type WizardPhoto,
} from '@/features/listings/stores/wizard-photo-store';
import { formatListingAttributes } from '@/features/listings/utils/listing-attributes';
import { pickupLocationLabel } from '@/features/listings/utils/fulfillment';
import type {
  ListingCategory,
  ListingCondition,
  ListingWithPhotos,
} from '@/features/listings/types/listing';
import FeeCalculator from '@/features/listings/components/fee-calculator';
import { formatPriceExact } from '@/features/shared/utils/format';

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
    title: title || 'Untitled Listing',
    price_cents: priceCents,
    condition: (condition ?? 'good') as ListingCondition,
    shipping_paid_by: pickupOnly ? null : shippingPaidBy,
    listing_photos: photos.map((p, position) => ({
      id: p.id,
      listing_id: 'listing-preview',
      image_url: wizardPhotoPreviewUrl(p),
      thumbnail_url: wizardPhotoPreviewUrl(p),
      position,
      focal_x: p.focus?.x ?? 50,
      focal_y: p.focus?.y ?? 50,
      created_at: '',
    })),
  } as unknown as ListingWithPhotos;

  const conditionTier = condition ? CONDITION_TIERS.find((t) => t.value === condition) : null;

  const isDescriptionTruncated = description.length > MAX_DESCRIPTION_LENGTH;
  const displayDescription = isDescriptionTruncated
    ? `${description.slice(0, MAX_DESCRIPTION_LENGTH)}…`
    : description;

  return (
    <div className={styles.step}>
      <h2 className={styles.heading}>Review Your Listing</h2>

      {/* What the buyer sees beside what the seller keeps. The card is the one buyers get in
          search and browse, built from what is in the wizard, in its `preview` form: a picture
          of it, with no save heart or photo arrows and nothing that can be clicked or focused. */}
      <div className={styles.overview}>
        <figure className={styles.preview}>
          <figcaption className={styles.label}>How Buyers Will See It</figcaption>
          <div className={styles.previewFrame}>
            <ListingCard listing={previewListing} preview />
          </div>
        </figure>

        <section className={styles.earnings} aria-labelledby="review-earnings">
          <h3 id="review-earnings" className={styles.label}>
            What You Keep
          </h3>
          <FeeCalculator price={priceCents} />
        </section>
      </div>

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
                ? 'Local Pickup Only'
                : offersPickup
                  ? "I'll Ship, or Local Pickup"
                  : "I'll Ship"}
            </dd>
          </div>

          {offersPickup && (
            <div className={styles.detailRow}>
              <dt className={styles.detailLabel}>Pickup Area</dt>
              <dd className={styles.detailValue}>{pickupPlace ?? 'Not Set'}</dd>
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
                  <dt className={styles.detailLabel}>Shipping Paid By</dt>
                  <dd className={styles.detailValue}>
                    {shippingPaidBy === 'buyer' ? 'Buyer' : 'Seller'}
                  </dd>
                </div>
              )}

              {shippingPaidBy === 'buyer' && shippingPriceCents > 0 && (
                <div className={styles.detailRow}>
                  <dt className={styles.detailLabel}>Shipping Price</dt>
                  <dd className={styles.detailValue}>{formatPriceExact(shippingPriceCents)}</dd>
                </div>
              )}
            </>
          )}
        </dl>
      </div>
    </div>
  );
}
