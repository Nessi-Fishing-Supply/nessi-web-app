'use client';

import Link from 'next/link';
import { HiOutlineShoppingBag } from 'react-icons/hi';
import type { SellerIdentity } from '@/features/listings/types/listing';
import { formatMemberName } from '@/features/members/utils/format-name';
import Avatar from '@/components/controls/avatar';
import RatingDisplay from '@/components/indicators/rating-display';
import { getSellerStats } from './seller-stats';
import styles from './seller-strip.module.scss';

interface SellerStripProps {
  seller: SellerIdentity;
  /** Shops have no home state of their own, so the listing's ships-from place stands in. */
  fallbackLocation?: string | null;
}

export default function SellerStrip({ seller, fallbackLocation = null }: SellerStripProps) {
  const isShop = seller.type === 'shop';
  const displayName = isShop
    ? seller.shop_name
    : formatMemberName(seller.first_name, seller.last_name);
  const href = isShop ? `/shop/${seller.slug}` : `/member/${seller.slug}`;
  const linkLabel = isShop ? 'View Shop' : 'View Profile';
  const stats = getSellerStats({
    ...seller,
    location: seller.type === 'member' ? seller.home_state : fallbackLocation,
  });
  const facts = [stats.salesLabel, stats.location, stats.memberSince].filter(
    (fact): fact is string => fact !== null,
  );

  return (
    <div className={styles.strip}>
      <div className={styles.top}>
        <div className={`${styles.info}${isShop ? ` ${styles.infoShop}` : ''}`}>
          <Avatar
            size="md"
            name={displayName}
            imageUrl={seller.avatar_url ?? undefined}
            isShop={isShop}
            decorative={!seller.avatar_url}
          />
          <span className={styles.name}>{displayName}</span>
          {isShop && (
            <span className={styles.shopBadge} aria-label="Shop">
              <HiOutlineShoppingBag aria-hidden="true" />
              Shop
            </span>
          )}
          {stats.isNew && !isShop && (
            <span className={styles.newBadge} aria-label="New Seller">
              New Seller
            </span>
          )}
        </div>
        <Link href={href} className={styles.viewLink}>
          {linkLabel}
        </Link>
      </div>
      {(stats.rating || facts.length > 0) && (
        <div className={styles.stats}>
          {stats.rating && (
            <RatingDisplay size="sm" average={stats.rating.average} count={stats.rating.count} />
          )}
          {facts.map((fact) => (
            <span key={fact} className={styles.fact}>
              {fact}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
