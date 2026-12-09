import Link from 'next/link';
import LocalDate from '@/components/indicators/local-date';
import { HiOutlineLocationMarker, HiOutlineTruck } from 'react-icons/hi';
import SellerStrip from '@/features/listings/components/seller-strip';
import ExpandableSection from '@/features/listings/components/expandable-section';
import CollapsibleCard from '@/components/layout/collapsible-card';
import ConditionBadge from '@/features/listings/components/condition-badge';
import ShareButton from '@/features/listings/components/share-button';
import SimilarItemsStrip from '@/features/listings/components/similar-items-strip';
import MoreFromSellerStrip from '@/features/listings/components/more-from-seller-strip';
import Container from '@/components/layout/container';
import { formatPrice, formatCount } from '@/features/shared/utils/format';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import { getCategoryLabel } from '@/features/listings/constants/category';
import { formatListingAttributes } from '@/features/listings/utils/listing-attributes';
import {
  describeListingFulfillmentParts,
  getFulfillmentOptions,
  pickupLocationLabel,
} from '@/features/listings/utils/fulfillment';
import type { ListingWithPhotos, SellerIdentity } from '@/features/listings/types/listing';
import MetaLine from '@/components/indicators/meta-line';
import { ListingBuyActions, ListingFlag, ListingGallery } from './listing-detail-islands';
import styles from './listing-detail.module.scss';

type Props = {
  listing: ListingWithPhotos;
  seller: SellerIdentity | null;
  currentUserId: string | null;
  /** The viewer blocked this seller: offers and messages to them are closed, and the page says so. */
  offersUnavailable?: boolean;
};

/** Past this many characters the display serif steps down so a long title does not run five lines. */
const LONG_TITLE_CHARS = 60;

/**
 * The listing page body: a Server Component. Everything that reads the same for every viewer
 * (breadcrumb, title, price, shipping line, specs, description, condition details, seller strip)
 * is HTML with no JavaScript of its own; the gallery, the buy / offer / message actions, the save
 * heart and the report link are client islands (`listing-detail-islands.tsx`) that hydrate on
 * their own. The markup is the same as when the whole body was a client component.
 */
export default function ListingDetail({
  listing,
  seller,
  currentUserId,
  offersUnavailable = false,
}: Props) {
  const isSold = listing.status === 'sold';
  const conditionTier = CONDITION_TIERS.find((t) => t.value === listing.condition);

  // Shipping terms and local pickup in one line (src/features/listings/utils/fulfillment.ts).
  // Pickup names the city and state only — never a street.
  const fulfillment = getFulfillmentOptions(listing);
  const isPickupOnly = fulfillment.pickup && !fulfillment.ships;
  const shippingLine = describeListingFulfillmentParts(listing);
  const pickupPlace = pickupLocationLabel(listing);
  const attributeRows = formatListingAttributes(listing.category, listing.attributes);

  // In the viewer's own time zone, after a stable server paint (LocalDate), like every other date.
  const listedAt = listing.published_at ?? listing.created_at;
  const watcherCount = listing.watcher_count ?? 0;
  const isLongTitle = listing.title.length > LONG_TITLE_CHARS;

  return (
    /* A Container, not a local `max-width: 1200px`. Same measure, same gutter ramp and same left
       edge as every other page and as the footer — the cap here happened to be right, but a page
       that spells its own column is one rename away from disagreeing with the rest. */
    <Container className={styles.page}>
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <ol className={styles.crumbList}>
          <li>
            <Link href="/">Home</Link>
          </li>
          <li>
            <Link href={`/category/${listing.category}`}>{getCategoryLabel(listing.category)}</Link>
          </li>
          <li aria-current="page" className={styles.crumbCurrent}>
            {listing.title}
          </li>
        </ol>
      </nav>
      {/* Two-column wrapper at lg */}
      <div className={styles.layout}>
        {/* Left column: Gallery */}
        <div className={styles.galleryColumn}>
          <ListingGallery listing={listing} currentUserId={currentUserId} />
        </div>

        {/* Right column: Details + Actions */}
        <div className={styles.detailsColumn}>
          {/* Condition badge */}
          <div className={styles.conditionRow}>
            <ConditionBadge condition={listing.condition} size="md" />
            {listing.quantity > 1 && (
              <span className={styles.quantityBadge}>{listing.quantity} available</span>
            )}
            <ShareButton listingId={listing.id} listingTitle={listing.title} />
          </div>

          {/* Title */}
          <h1 className={`${styles.title}${isLongTitle ? ` ${styles.titleLong}` : ''}`}>
            {listing.title}
          </h1>

          {isSold ? (
            /* A sold listing is not for sale, so it shows no live price and no shipping promise. */
            <div className={styles.priceRow}>
              <MetaLine
                as="span"
                className={styles.soldLine}
                parts={['Sold', listing.sold_at ? <LocalDate value={listing.sold_at} /> : null]}
              />
            </div>
          ) : (
            <>
              <div className={styles.priceRow}>
                <span className={styles.price}>{formatPrice(listing.price_cents)}</span>
              </div>
              {shippingLine && (
                <div className={styles.shippingRow}>
                  {isPickupOnly ? (
                    <HiOutlineLocationMarker className={styles.shippingIcon} aria-hidden="true" />
                  ) : (
                    <HiOutlineTruck className={styles.shippingIcon} aria-hidden="true" />
                  )}
                  <span
                    className={
                      listing.shipping_paid_by === 'seller'
                        ? styles.shippingFree
                        : styles.shippingLabel
                    }
                  >
                    <MetaLine as="span" parts={shippingLine} />
                  </span>
                </div>
              )}
              {(listedAt || watcherCount > 0) && (
                <MetaLine
                  className={styles.metaLine}
                  parts={[
                    listedAt ? <LocalDate value={listedAt} prefix="Listed" /> : null,
                    watcherCount > 0 ? `${formatCount(watcherCount)} watching` : null,
                  ]}
                />
              )}
            </>
          )}

          {/* Action buttons (client island: depends on the viewer and the identity they act as) */}
          <ListingBuyActions
            listing={listing}
            seller={seller}
            currentUserId={currentUserId}
            offersUnavailable={offersUnavailable}
          />

          {/* Seller strip */}
          {seller && (
            <div className={styles.sellerSection}>
              <SellerStrip
                seller={seller}
                fallbackLocation={
                  [listing.location_city, listing.location_state].filter(Boolean).join(', ') || null
                }
              />
            </div>
          )}
        </div>

        {/* Below the gallery, in the left column at lg. They sit inside .layout so the row is as
            tall as the whole left column: the buy column is sticky within that row, and when the
            row was only the gallery's height it scrolled away after the first screen. */}
        {isSold && (
          <div className={styles.leftColumnBlock}>
            <SimilarItemsStrip
              listingId={listing.id}
              category={listing.category}
              condition={listing.condition}
            />
          </div>
        )}

        <div className={styles.belowFold}>
          {/* About this listing */}
          {listing.description && (
            <section className={styles.contentSection}>
              <h2 className={styles.sectionTitle}>About this listing</h2>
              <ExpandableSection maxCollapsedLines={4}>
                <p className={styles.descriptionText}>{listing.description}</p>
              </ExpandableSection>
            </section>
          )}

          {/* Product specs */}
          <section className={styles.contentSection} aria-labelledby="listing-specs-title">
            <h2 id="listing-specs-title" className={styles.sectionTitle}>
              Product specs
            </h2>
            <dl className={styles.specsTable}>
              <div className={styles.specRow}>
                <dt className={styles.specLabel}>Condition</dt>
                <dd className={styles.specValue}>{conditionTier?.label ?? listing.condition}</dd>
              </div>
              {listing.brand && (
                <div className={styles.specRow}>
                  <dt className={styles.specLabel}>Brand</dt>
                  <dd className={styles.specValue}>{listing.brand}</dd>
                </div>
              )}
              {listing.model && (
                <div className={styles.specRow}>
                  <dt className={styles.specLabel}>Model</dt>
                  <dd className={styles.specValue}>{listing.model}</dd>
                </div>
              )}
              {listing.category && (
                <div className={styles.specRow}>
                  <dt className={styles.specLabel}>Category</dt>
                  <dd className={styles.specValue}>{getCategoryLabel(listing.category)}</dd>
                </div>
              )}
              {/* Gear attributes for the category, after the fixed rows; empty ones are omitted. */}
              {attributeRows.map((row) => (
                <div key={row.key} className={styles.specRow}>
                  <dt className={styles.specLabel}>{row.label}</dt>
                  <dd className={styles.specValue}>{row.value}</dd>
                </div>
              ))}
              {fulfillment.pickup && (
                <div className={styles.specRow}>
                  <dt className={styles.specLabel}>Local pickup</dt>
                  <dd className={styles.specValue}>
                    {pickupPlace ? `Yes, in ${pickupPlace}` : 'Yes'}
                  </dd>
                </div>
              )}
              {listing.location_state && (
                <div className={styles.specRow}>
                  <dt className={styles.specLabel}>Location</dt>
                  <dd className={styles.specValue}>
                    {listing.location_city ? `${listing.location_city}, ` : ''}
                    {listing.location_state}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {/* Condition details accordion */}
          {conditionTier && (
            <section className={`${styles.contentSection} ${styles.accordionSection}`}>
              <CollapsibleCard title="Condition details" variant="flat" defaultExpanded>
                <p className={styles.descriptionText}>{conditionTier.description}</p>
              </CollapsibleCard>
            </section>
          )}

          {/* Report */}
          <ListingFlag listing={listing} currentUserId={currentUserId} />
        </div>
      </div>

      {/* Outside .belowFold: the strips span the page column rather than the 58% reading measure. */}
      {!isSold && (
        <SimilarItemsStrip
          listingId={listing.id}
          category={listing.category}
          condition={listing.condition}
        />
      )}
      {seller && (
        <MoreFromSellerStrip
          sellerId={listing.seller_id}
          seller={seller}
          shopId={listing.shop_id ?? undefined}
          excludeListingId={listing.id}
        />
      )}
    </Container>
  );
}
