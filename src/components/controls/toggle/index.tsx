'use client';

import { memo, useCallback } from 'react';
import styles from './toggle.module.scss';

interface ToggleProps {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
  /** The id of the visible label. A `<label for>` naming a button is not honored everywhere. */
  ariaLabelledBy?: string;
}

function Toggle({
  id,
  checked,
  onChange,
  disabled = false,
  ariaLabel,
  ariaLabelledBy,
}: ToggleProps) {
  const handleClick = useCallback(() => {
    if (disabled) return;
    onChange(!checked);
  }, [disabled, checked, onChange]);

  return (
    <button
      id={id}
      type="button"
      role="switch"
      className={`${styles.track} ${checked ? styles.trackOn : ''}`}
      aria-checked={checked}
      aria-disabled={disabled}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      onClick={handleClick}
    >
      <span className={styles.thumb} />
    </button>
  );
}

export default memo(Toggle);
