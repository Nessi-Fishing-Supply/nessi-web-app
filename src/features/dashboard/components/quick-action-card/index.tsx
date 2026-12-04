'use client';

import { useId, type ReactNode } from 'react';
import IntentLink from '@/components/navigation/intent-link';
import { HiChevronRight } from 'react-icons/hi';
import styles from './quick-action-card.module.scss';

interface QuickActionCardProps {
  icon: ReactNode;
  label: string;
  badge?: number;
  /** Screen-reader description of the badge (e.g. "3 unread"); defaults to "N items". */
  badgeLabel?: string;
  /** Reserves the badge slot with an em dash and marks the link busy while the count query loads. */
  badgeLoading?: boolean;
  subtitle?: string;
  href: string;
  className?: string;
}

export default function QuickActionCard({
  icon,
  label,
  badge,
  badgeLabel,
  badgeLoading = false,
  subtitle,
  href,
  className,
}: QuickActionCardProps) {
  const labelId = useId();
  const subtitleId = useId();
  const badgeId = useId();

  const badgeValue = !badgeLoading && typeof badge === 'number' && badge > 0 ? badge : null;
  const describedBy =
    [subtitle ? subtitleId : null, badgeValue !== null ? badgeId : null]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <IntentLink
      href={href}
      className={`${styles.card}${className ? ` ${className}` : ''}`}
      aria-labelledby={labelId}
      aria-describedby={describedBy}
      aria-busy={badgeLoading || undefined}
    >
      <div className={styles.iconWrap} aria-hidden="true">
        {icon}
      </div>
      <div className={styles.text}>
        <span id={labelId} className={styles.label}>
          {label}
        </span>
        {subtitle && (
          <span id={subtitleId} className={styles.subtitle}>
            {subtitle}
          </span>
        )}
      </div>
      {badgeLoading && (
        <span className={styles.badge} aria-hidden="true">
          —
        </span>
      )}
      {badgeValue !== null && (
        <>
          <span className={styles.badge} aria-hidden="true">
            {badgeValue > 99 ? '99+' : badgeValue}
          </span>
          <span id={badgeId} className="sr-only">
            {badgeLabel ?? `${badgeValue} items`}
          </span>
        </>
      )}
      <HiChevronRight className={styles.chevron} aria-hidden="true" />
    </IntentLink>
  );
}
