'use client';

import { useId } from 'react';
import { FaRegStar, FaStar } from 'react-icons/fa';
import styles from './star-input.module.scss';

const STARS = [1, 2, 3, 4, 5] as const;

export const STAR_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Great',
  5: 'Excellent',
};

interface StarInputProps {
  value: number;
  onChange: (rating: number) => void;
  error?: string;
  disabled?: boolean;
}

/**
 * A five-star rating picker built on native radios, so arrow keys, focus and the screen-reader
 * announcement ("3 stars, Good, 3 of 5") come from the platform. The radios are visually hidden
 * and each star is the label of its radio; a star is filled when it is at or below the choice.
 */
export default function StarInput({ value, onChange, error, disabled = false }: StarInputProps) {
  const name = useId();
  const errorId = `${name}-error`;

  return (
    // radiogroup: aria-required and aria-invalid are not allowed on the fieldset's implicit
    // group role and were ignored (audit A-N10).
    <fieldset
      className={styles.fieldset}
      role="radiogroup"
      aria-labelledby={`${name}-legend`}
      aria-required="true"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
      disabled={disabled}
    >
      <legend id={`${name}-legend`} className={styles.legend}>
        Your Rating
      </legend>
      <div className={styles.row}>
        {STARS.map((star) => {
          const filled = star <= value;
          const id = `${name}-${star}`;
          return (
            <span key={star} className={styles.option}>
              <input
                id={id}
                type="radio"
                name={name}
                value={star}
                checked={value === star}
                onChange={() => onChange(star)}
                className={styles.radio}
              />
              <label htmlFor={id} className={`${styles.star} ${filled ? styles.filled : ''}`}>
                {filled ? <FaStar aria-hidden="true" /> : <FaRegStar aria-hidden="true" />}
                <span className="sr-only">
                  {star} {star === 1 ? 'star' : 'stars'}, {STAR_LABELS[star]}
                </span>
              </label>
            </span>
          );
        })}
        <span className={styles.caption} aria-hidden="true">
          {value ? STAR_LABELS[value] : 'Choose a rating'}
        </span>
      </div>
      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
