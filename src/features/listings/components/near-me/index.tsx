'use client';

import { HiOutlineLocationMarker } from 'react-icons/hi';
import Button from '@/components/controls/button';
import styles from './near-me.module.scss';

interface NearMeProps {
  /** The results are in "Near me" order right now. */
  active: boolean;
  isLocating: boolean;
  onPress: () => void;
  /** One line under the button: what it does, where distance is measured from, or why not. */
  note: string;
  /**
   * Announce the note. Set where this is the only place the outcome shows (the filter sheet,
   * which covers the page); left off beside the results, whose own line announces it.
   */
  live?: boolean;
}

/**
 * "Use my location", above the state list in the Location filter group. Pressing it is the only
 * thing that asks the browser where the visitor is; it then sorts the results nearest first.
 */
export default function NearMe({ active, isLocating, onPress, note, live = false }: NearMeProps) {
  return (
    <div className={styles.root}>
      <Button
        variant="ghost"
        size="sm"
        fullWidth
        icon={<HiOutlineLocationMarker aria-hidden="true" />}
        iconPosition="left"
        loading={isLocating}
        onClick={onPress}
      >
        {active ? 'Update My Location' : 'Use My Location'}
      </Button>
      <p className={styles.note} role={live ? 'status' : undefined}>
        {note}
      </p>
    </div>
  );
}
