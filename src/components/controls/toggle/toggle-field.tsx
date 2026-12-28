'use client';

import Toggle from './index';
import styles from './toggle-field.module.scss';

export interface ToggleFieldProps {
  /** The switch's id. The label and help ids are derived from it. */
  id: string;
  label: string;
  /** One line under the label saying what "on" does. Read as the switch's description. */
  helperText?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Replaces the visible label as the accessible name when the name has to say more than it. */
  ariaLabel?: string;
  className?: string;
}

/**
 * The labeled switch row: label and optional one-line help on the left, the switch on the right
 * (the browse rail's Free Shipping row, with room for help). Use it for one setting that is on or
 * off and stands on its own. Choosing from a set, or agreeing to something, stays a `Checkbox`.
 *
 * The text is a `<label for>` the height of the row, so a tap anywhere on it flips the switch; the
 * switch takes its name from the label text alone (`aria-labelledby`) and its description from the
 * help, so the help is not read as part of the name.
 */
export default function ToggleField({
  id,
  label,
  helperText,
  checked,
  onChange,
  disabled = false,
  ariaLabel,
  className,
}: ToggleFieldProps) {
  const labelId = `${id}-label`;
  const helpId = `${id}-help`;

  return (
    <div
      className={[styles.row, disabled && styles.rowDisabled, className].filter(Boolean).join(' ')}
    >
      <label htmlFor={id} className={styles.text}>
        <span id={labelId} className={styles.label}>
          {label}
        </span>
        {helperText && (
          <span id={helpId} className={styles.help}>
            {helperText}
          </span>
        )}
      </label>
      <Toggle
        id={id}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        ariaLabel={ariaLabel}
        ariaLabelledBy={ariaLabel ? undefined : labelId}
        ariaDescribedBy={helperText ? helpId : undefined}
      />
    </div>
  );
}
