import type { CSSProperties } from 'react';

import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import type { ListingCondition } from '@/features/listings/types/listing';

import styles from './condition-track.module.scss';

/**
 * The scale, worst on the left and best on the right.
 *
 * `CONDITION_TIERS` is ordered best -> worst — that order is load-bearing for
 * `getRecommendationsServer`, which slices it to find adjacent tiers — so the track reverses a
 * COPY of it. Reversing in place would silently flip recommendations and the condition filter.
 *
 * Reading the shared constant rather than restating six labels is the point: `ConditionBadge`,
 * `ConditionSelector` and this track can never disagree about how many tiers exist or what they
 * are called, and adding a seventh tier to the database widens the track automatically.
 */
const SCALE = [...CONDITION_TIERS].reverse();

/**
 * The number of GAPS between dots — the denominator the stylesheet divides by to place the fill.
 *
 * This has to travel to CSS with the step, not be pinned there as a literal. The dots are laid out
 * `space-between`, so dot `n` sits at `d/2 + n * (width - d) / gaps`; a stylesheet that hardcoded
 * `/ 5` would keep placing the fill on the six-tier grid the moment a seventh tier is added to the
 * `listing_condition` enum, desynchronizing every step and running the fill 19% past the end of
 * the rail at the top tier. `Math.max(..., 1)` keeps a hypothetical single-tier scale from
 * dividing by zero, which would invalidate the whole `calc()`.
 */
const SCALE_GAPS = Math.max(SCALE.length - 1, 1);

interface ConditionTrackProps {
  /** The tier to mark as reached. Anything not on the scale renders nothing. */
  condition: ListingCondition;
  className?: string;
}

/**
 * Condition Track — a read-only display of where a listing sits on the six-tier condition scale.
 *
 * This is the DISPLAY half of condition grading. The input half —
 * `features/listings/components/condition-selector` — is a vertical radio list used when creating
 * a listing. They coexist deliberately: one takes an answer, this one shows it.
 */
export default function ConditionTrack({ condition, className }: ConditionTrackProps) {
  const step = SCALE.findIndex((tier) => tier.value === condition);

  if (step === -1) return null;

  const tier = SCALE[step];
  const rank = step + 1;

  return (
    <div
      className={`${styles.root}${className ? ` ${className}` : ''}`}
      role="img"
      aria-label={`Condition: ${tier.label}, ${rank} of ${SCALE.length}, where ${SCALE.length} is best.`}
    >
      <div className={styles.line}>
        <div
          className={styles.fill}
          style={
            {
              '--condition-track-step': step,
              '--condition-track-gaps': SCALE_GAPS,
            } as CSSProperties
          }
        />
      </div>

      <div className={styles.tier}>
        {SCALE.map((scaleTier, index) => (
          <span
            key={scaleTier.value}
            className={styles.dot}
            data-reached={index <= step ? 'true' : 'false'}
          />
        ))}
      </div>

      <span className={styles.label}>{tier.label}</span>
    </div>
  );
}
