'use client';

import { HiArrowUp, HiArrowDown, HiMinus } from 'react-icons/hi';
import styles from './kpi-stat-tile.module.scss';

export interface KpiTrend {
  direction: 'up' | 'down' | 'flat';
  value: string;
  period: string;
}

interface KpiStatTileProps {
  label: string;
  value: string;
  /** Omit for tiles with no honest trend (no trend row is rendered). */
  trend?: KpiTrend;
  /** Renders an em dash placeholder with aria-busy while the source query loads. */
  isLoading?: boolean;
  className?: string;
}

const trendIcons = {
  up: HiArrowUp,
  down: HiArrowDown,
  flat: HiMinus,
};

const trendClasses = {
  up: styles.trendUp,
  down: styles.trendDown,
  flat: styles.trendFlat,
};

export default function KpiStatTile({
  label,
  value,
  trend,
  isLoading = false,
  className,
}: KpiStatTileProps) {
  const TrendIcon = trend ? trendIcons[trend.direction] : null;

  return (
    <div
      className={`${styles.tile}${isLoading ? ` ${styles.loading}` : ''}${className ? ` ${className}` : ''}`}
      aria-busy={isLoading || undefined}
    >
      <p className={styles.label}>{label}</p>
      {/* The comparison sits beside the figure, two short lines the figure's height, so a tile
          with a trend is exactly as tall as one without. */}
      <div className={styles.figure}>
        <p className={styles.value}>{isLoading ? '—' : value}</p>
        {trend && TrendIcon && !isLoading && (
          <p className={`${styles.trend} ${trendClasses[trend.direction]}`}>
            <span className={styles.trendDelta}>
              <TrendIcon className={styles.trendIcon} aria-hidden="true" />
              <span className={styles.trendValue}>{trend.value}</span>
            </span>{' '}
            <span className={styles.trendPeriod}>{trend.period}</span>
          </p>
        )}
      </div>
    </div>
  );
}
