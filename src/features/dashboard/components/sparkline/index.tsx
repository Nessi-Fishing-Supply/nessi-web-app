'use client';

import styles from './sparkline.module.scss';

interface SparklineProps {
  data: number[];
  /** Any CSS colour, including var(--token) — applied through inline CSS so custom properties resolve. */
  color?: string;
  width?: number;
  height?: number;
  className?: string;
}

export default function Sparkline({
  data,
  color = 'var(--color-primary-400)',
  width = 120,
  height = 32,
  className,
}: SparklineProps) {
  if (data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const padding = 2;

  const points = data.map((value, index) => {
    const x = padding + (index / (data.length - 1)) * (width - padding * 2);
    const y = padding + ((max - value) / range) * (height - padding * 2);
    return `${x},${y}`;
  });

  const polylinePoints = points.join(' ');

  const areaPoints = [
    `${padding},${height - padding}`,
    ...points,
    `${width - padding},${height - padding}`,
  ].join(' ');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={`${styles.sparkline}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      <polygon points={areaPoints} fillOpacity={0.08} stroke="none" style={{ fill: color }} />
      <polyline
        points={polylinePoints}
        fill="none"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        style={{ stroke: color }}
      />
    </svg>
  );
}
