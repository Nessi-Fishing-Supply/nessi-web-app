import type { ReactNode } from 'react';
import Avatar from '@/components/controls/avatar';
import RatingDisplay from '@/components/indicators/rating-display';
import styles from './profile-header.module.scss';

interface ProfileHeaderProps {
  name: string;
  handle: string;
  avatarUrl: string | null;
  avatarAlt: string;
  /** Shops take the shared Avatar's accent ring, at profile scale; members a plain circle. */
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
  isShop = false,
  rating,
  facts,
  children,
  actions,
}: ProfileHeaderProps) {
  return (
    <header className={styles.header}>
      {/* 112px on a phone, 144px from md. Never preloaded: it is above the fold but it is not
          the page's LCP element (the first listing card is), and a second preload competes. */}
      <Avatar
        name={name}
        alt={avatarAlt}
        imageUrl={avatarUrl ?? undefined}
        isShop={isShop}
        size={{ base: '2xl', md: '3xl' }}
      />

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
