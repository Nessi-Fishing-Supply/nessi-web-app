'use client';

import { useEffect, useRef, useState } from 'react';
import {
  PRICE_BUCKET_COUNT,
  PRICE_TOP_INDEX,
  clampPriceRange,
  formatPriceStop,
  histogramHeights,
  maxCentsAtIndex,
  maxIndexForCents,
  minCentsAtIndex,
  minIndexForCents,
} from '@/features/listings/utils/price-scale';
import { formatPrice } from '@/features/shared/utils/format';
import styles from './price-range-filter.module.scss';

/** The price params to write, in cents. A key that is present and `undefined` removes its param. */
export interface PriceRangePatch {
  price_min?: number | undefined;
  price_max?: number | undefined;
}

interface PriceRangeFilterProps {
  /** `price_min` from the URL, in cents. */
  min: number | undefined;
  /** `price_max` from the URL, in cents. */
  max: number | undefined;
  /** Called when a thumb is let go, never while it moves. */
  onChange: (patch: PriceRangePatch) => void;
  /** Listings per price band, one count per bar (`utils/price-scale.ts`); flat until it arrives. */
  histogram?: readonly number[];
}

type Thumb = 'min' | 'max';
type Draft = { min?: number; max?: number };

function percent(index: number): string {
  return `${(index / PRICE_TOP_INDEX) * 100}%`;
}

/**
 * The price filter: a two-thumb slider on a stepped scale, under a small chart of how many
 * listings sit in each price band.
 *
 * Two native range inputs lie over one drawn track, so the keyboard (arrows, Page Up / Down,
 * Home / End) and a screen reader get a real slider for each bound. The thumbs cannot cross, and
 * the two drawn discs sit outside the range they bound (the minimum's to its left, the maximum's
 * to its right), so they never cover each other even one stop apart. The
 * range reads out live while a thumb moves; the search only runs when it is let go (pointer up,
 * key up, or leaving the field), so a drag is one search and not one per step.
 */
export default function PriceRangeFilter({ min, max, onChange, histogram }: PriceRangeFilterProps) {
  const committed = clampPriceRange(minIndexForCents(min), maxIndexForCents(max));

  // Where the thumbs have been moved to, until the URL shows it. Dropped when the URL's range
  // changes from anywhere: this slider, the chip, Clear all, Back.
  const [draft, setDraft] = useState<Draft>({});
  const urlRange = `${min ?? ''}:${max ?? ''}`;
  const [seenRange, setSeenRange] = useState(urlRange);
  if (seenRange !== urlRange) {
    setSeenRange(urlRange);
    setDraft({});
  }

  const shown = clampPriceRange(draft.min ?? committed.min, draft.max ?? committed.max);

  const minRef = useRef<HTMLInputElement>(null);
  const maxRef = useRef<HTMLInputElement>(null);
  /** A key is down on a thumb: its change events are steps of one gesture, not the end of it. */
  const keyHeld = useRef(false);
  /** The last range sent, so the same release is not sent twice (change, then blur). */
  const sent = useRef<string | null>(null);
  const latest = useRef({ committed, shown, draft, onChange });

  useEffect(() => {
    latest.current = { committed, shown, draft, onChange };
  });

  useEffect(() => {
    sent.current = null;
  }, [urlRange]);

  const move = (thumb: Thumb, raw: number) => {
    const index = thumb === 'min' ? Math.min(raw, shown.max - 1) : Math.max(raw, shown.min + 1);
    setDraft((current) => ({ ...current, [thumb]: index }));
  };

  /**
   * Writes the range once a thumb is let go. It reads the input itself, not state: the browser's
   * `change` can arrive before React has rendered the last step.
   */
  const commit = (thumb: Thumb) => {
    const input = thumb === 'min' ? minRef.current : maxRef.current;
    if (!input) return;
    const now = latest.current;
    const raw = Number(input.value);
    const index =
      thumb === 'min' ? Math.min(raw, now.shown.max - 1) : Math.max(raw, now.shown.min + 1);

    // A bound moved a moment ago may not be in the URL yet; it is sent again with this one, so
    // the second write cannot undo the first.
    const next: Draft = { ...now.draft, [thumb]: index };
    const patch: PriceRangePatch = {};
    if (next.min !== undefined && next.min !== now.committed.min) {
      patch.price_min = minCentsAtIndex(next.min);
    }
    if (next.max !== undefined && next.max !== now.committed.max) {
      patch.price_max = maxCentsAtIndex(next.max);
    }

    const writesMin = 'price_min' in patch;
    const writesMax = 'price_max' in patch;
    if (!writesMin && !writesMax) {
      // Back where the URL already is: nothing to write, nothing left to show ahead of it.
      if (now.draft.min !== undefined || now.draft.max !== undefined) setDraft({});
      return;
    }

    const key = `${writesMin ? (patch.price_min ?? 'none') : ''}:${writesMax ? (patch.price_max ?? 'none') : ''}`;
    if (sent.current === key) return;
    sent.current = key;
    now.onChange(patch);
  };

  // React's onChange is the input event (every step). The browser's own `change` fires once, when
  // the thumb is let go, and React does not surface it for a value it has already seen.
  useEffect(() => {
    const inputs: [Thumb, HTMLInputElement | null][] = [
      ['min', minRef.current],
      ['max', maxRef.current],
    ];
    const cleanups = inputs.map(([thumb, input]) => {
      if (!input) return () => {};
      const onNativeChange = () => {
        if (!keyHeld.current) commit(thumb);
      };
      input.addEventListener('change', onNativeChange);
      return () => input.removeEventListener('change', onNativeChange);
    });
    return () => cleanups.forEach((cleanup) => cleanup());
    // `commit` reads everything it needs through refs.
  }, []);

  const holdKey = () => {
    keyHeld.current = true;
  };
  const releaseKey = () => {
    keyHeld.current = false;
  };
  /** Key up, or leaving the field: the gesture is over. */
  const release = (thumb: Thumb) => {
    keyHeld.current = false;
    commit(thumb);
  };

  const isFiltered = min !== undefined || max !== undefined;
  const isMoved = draft.min !== undefined || draft.max !== undefined;

  // At rest the text states the filter exactly as the URL has it (a link may carry a price that is
  // not on a stop); while a thumb moves it states the stop under it.
  const low =
    draft.min !== undefined || min === undefined ? formatPriceStop(shown.min) : formatPrice(min);
  const high =
    draft.max !== undefined || max === undefined ? formatPriceStop(shown.max) : formatPrice(max);
  const readout = isFiltered || isMoved ? `${low} – ${high}` : 'Any Price';

  const heights = histogramHeights(histogram ?? []);

  const reset = () => {
    onChange({ price_min: undefined, price_max: undefined });
    // The button is about to go; leave focus on the control it reset.
    minRef.current?.focus();
  };

  return (
    <fieldset className={styles.fieldset}>
      <legend className="sr-only">Filter by Price Range</legend>

      <div className={styles.head}>
        <p className={styles.readout}>{readout}</p>
        {isFiltered ? (
          <button type="button" className={styles.reset} onClick={reset}>
            Reset<span className="sr-only"> Price Range</span>
          </button>
        ) : null}
      </div>

      <div className={styles.plot}>
        {/* Decorative: the result count says what a range holds. */}
        <div className={styles.bars} aria-hidden="true">
          {Array.from({ length: PRICE_BUCKET_COUNT }, (_, i) => (
            <span
              key={i}
              className={styles.bar}
              data-in={i >= shown.min && i < shown.max ? 'true' : undefined}
              style={{ height: `${Math.round((heights[i] ?? 0) * 100)}%` }}
            />
          ))}
        </div>

        {/* Where both thumbs sit in the upper half the minimum is the one with room to move, so
            it goes on top where the two overlap; in the lower half the maximum does. */}
        <div
          className={styles.track}
          data-front={shown.min + shown.max > PRICE_TOP_INDEX ? 'min' : 'max'}
        >
          <span className={styles.rail} />
          <span
            className={styles.fill}
            style={{ left: percent(shown.min), right: percent(PRICE_TOP_INDEX - shown.max) }}
          />

          <input
            ref={minRef}
            type="range"
            className={`${styles.input} ${styles.inputMin}`}
            min={0}
            max={PRICE_TOP_INDEX}
            step={1}
            value={shown.min}
            aria-label="Minimum Price"
            aria-valuetext={shown.min === 0 ? 'No Minimum' : low}
            onChange={(event) => move('min', Number(event.target.value))}
            onKeyDown={holdKey}
            onKeyUp={() => release('min')}
            onPointerDown={releaseKey}
            onBlur={() => release('min')}
          />
          <span
            className={`${styles.thumb} ${styles.thumbMin}`}
            style={{ left: percent(shown.min) }}
          />

          <input
            ref={maxRef}
            type="range"
            className={styles.input}
            min={0}
            max={PRICE_TOP_INDEX}
            step={1}
            value={shown.max}
            aria-label="Maximum Price"
            aria-valuetext={shown.max === PRICE_TOP_INDEX ? 'No Maximum' : high}
            onChange={(event) => move('max', Number(event.target.value))}
            onKeyDown={holdKey}
            onKeyUp={() => release('max')}
            onPointerDown={releaseKey}
            onBlur={() => release('max')}
          />
          <span
            className={`${styles.thumb} ${styles.thumbMax}`}
            style={{ left: percent(shown.max) }}
          />
        </div>

        <div className={styles.ends} aria-hidden="true">
          <span>{formatPriceStop(0)}</span>
          <span>{formatPriceStop(PRICE_TOP_INDEX)}</span>
        </div>
      </div>
    </fieldset>
  );
}
