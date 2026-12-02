import type { ReactNode } from 'react';
import Image from 'next/image';
import RatingDisplay from '@/components/indicators/rating-display';
import styles from './profile-header.module.scss';

interface ProfileHeaderProps {
  name: string;
  handle: string;
  avatarUrl: string | null;
  avatarAlt: string;
  initials: string;
  /** Shops get the rounded-square mark the shared Avatar uses for shops; members a circle. */
  isShop?: boolean;
  /** Seller rating. `null` renders no rating line at all (a member who does not sell). */
  rating: { average: number | null; count: number } | null;
  /** Short facts joined by middots: "210 sales", "640 followers", "On Nessi since May 2025". */
  facts: ReactNode[];
  /** Lines under the facts: the shop/owner link, the description. */
  children?: ReactNode;
  /** Follow and Message, or nothing on your own profile. */
  actions?: ReactNode;
}

/**
 * The public identity block shared by `/shop/[slug]` and `/member/[slug]`, so the two pages have
 * one composition rather than two that drifted apart: centered and stacked on a phone, avatar
 * beside the text from `md`. The rating links to the page's Reviews section, which both pages
 * render with `id="reviews"`.
 */
export default function ProfileHeader({
  name,
  handle,
  avatarUrl,
  avatarAlt,
  initials,
  isShop = false,
  rating,
  facts,
  children,
  actions,
}: ProfileHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={`${styles.avatar} ${isShop ? styles.shopAvatar : ''}`}>
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt={avatarAlt}
            fill
            priority
            sizes="(max-width: 768px) 112px, 144px"
            style={{ objectFit: 'cover' }}
          />
        ) : (
          <div className={styles.avatarFallback} aria-hidden="true">
            {initials}
          </div>
        )}
      </div>

      <div className={styles.info}>
        <h1 className={styles.name}>{name}</h1>
        <p className={styles.handle}>@{handle}</p>

        {rating &&
          (rating.count > 0 && rating.average != null ? (
            <a href="#reviews" className={styles.ratingLink}>
              <RatingDisplay average={rating.average} count={rating.count} />
            </a>
          ) : (
            <RatingDisplay average={0} count={0} showEmptyState className={styles.rating} />
          ))}

        {facts.length > 0 && (
          <ul className={styles.facts}>
            {facts.map((fact, i) => (
              <li key={typeof fact === 'string' ? fact : i}>{fact}</li>
            ))}
          </ul>
        )}

        {children}

        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </header>
  );
}
