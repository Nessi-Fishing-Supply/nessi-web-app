import React from 'react';
import { HiLocationMarker } from 'react-icons/hi';
import styles from './location-chip.module.scss';

type LocationChipVariant = 'inline' | 'pill' | 'pickup';

interface LocationChipProps {
  location: string;
  variant?: LocationChipVariant;
  /**
   * Text placed immediately before `location`. Defaults per variant: the pickup
   * variant carries the design system's "Local pickup — " lead-in, inline and
   * pill carry none. Pass an explicit '' to suppress a default.
   */
  prefix?: string;
  className?: string;
}

const DEFAULT_PREFIX: Record<LocationChipVariant, string> = {
  inline: '',
  pill: '',
  pickup: 'Local pickup — ',
};

const LocationChip: React.FC<LocationChipProps> = ({
  location,
  variant = 'inline',
  prefix,
  className,
}) => {
  const label = `${prefix ?? DEFAULT_PREFIX[variant]}${location}`;

  return (
    <span className={`${styles.root} ${styles[variant]} ${className ?? ''}`}>
      <HiLocationMarker className={styles.icon} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

export default LocationChip;
