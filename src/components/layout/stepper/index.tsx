'use client';

import React from 'react';
import { HiCheck, HiMinus } from 'react-icons/hi';
import styles from './stepper.module.scss';

export interface StepperStep {
  /** Shown at md+ only. Omit for a numbers-only stepper (the DS's mobile treatment). */
  label?: string;
  /** A step the flow legitimately jumps over — local pickup skips Shipping, for example. */
  skipped?: boolean;
  /** Why it is not needed, shown under the label and in its name ("pickup order"). */
  skippedNote?: string;
  /**
   * Done regardless of where `current` is — every step of a listing that is already published,
   * opened in the edit wizard. Without it a step after `current` reads "not started".
   */
  completed?: boolean;
  /** Never a link back, even when `onStepClick` is set (a skipped step the flow cannot return to). */
  disabled?: boolean;
}

interface StepperProps {
  steps: StepperStep[];
  /** 1-indexed position in `steps`. */
  current: number;
  /** Makes reached steps clickable. Receives the 1-indexed step number. */
  onStepClick?: (step: number) => void;
  /**
   * The furthest step `onStepClick` will act on (1-indexed). Steps past it render as static text
   * rather than as buttons that silently do nothing (audit A-M11). Defaults to every step.
   */
  reachable?: number;
  /** Accessible name for the surrounding nav landmark. */
  ariaLabel?: string;
  className?: string;
}

type StepState = 'completed' | 'current' | 'skipped' | 'upcoming';

function stateOf(index: number, current: number, step: StepperStep): StepState {
  const number = index + 1;
  if (number === current) return 'current';
  if (step.skipped) return 'skipped';
  if (number < current || step.completed) return 'completed';
  return 'upcoming';
}

const STATE_WORD: Record<StepState, string> = {
  completed: 'done',
  current: 'you are here',
  skipped: 'not needed',
  upcoming: 'not started',
};

export default function Stepper({
  steps,
  current,
  onStepClick,
  reachable,
  ariaLabel = 'Progress',
  className,
}: StepperProps) {
  const total = steps.length;

  return (
    <nav aria-label={ariaLabel} className={`${styles.nav} ${className ?? ''}`.trim()}>
      <ol className={styles.list}>
        {steps.map((step, index) => {
          const number = index + 1;
          const state = stateOf(index, current, step);
          const isCurrent = state === 'current';
          const isClickable =
            !!onStepClick &&
            !isCurrent &&
            !step.disabled &&
            (reachable === undefined || number <= reachable);

          const itemClass = `${styles.item} ${styles[state]}${
            isClickable ? ` ${styles.clickable}` : ''
          }`;

          const name = step.label ? `${step.label}, step` : 'Step';
          const note = state === 'skipped' && step.skippedNote ? ` (${step.skippedNote})` : '';
          const status = `${name} ${number} of ${total} — ${STATE_WORD[state]}${note}`;

          // Done is a check, not needed is a dash: a step the flow jumps over reads as settled,
          // not as an unfinished dashed placeholder.
          const circleContent =
            state === 'completed' ? (
              <HiCheck className={styles.checkIcon} aria-hidden="true" />
            ) : state === 'skipped' ? (
              <HiMinus className={styles.skipIcon} aria-hidden="true" />
            ) : (
              <span className={styles.number} aria-hidden="true">
                {number}
              </span>
            );

          return (
            <li key={number} className={itemClass} aria-current={isCurrent ? 'step' : undefined}>
              {index > 0 && <span className={styles.connector} aria-hidden="true" />}

              {isClickable ? (
                <button
                  type="button"
                  className={styles.circleButton}
                  onClick={() => onStepClick?.(number)}
                  aria-label={`Go to ${status}`}
                >
                  {circleContent}
                </button>
              ) : (
                <>
                  <span className={styles.circle} aria-hidden="true">
                    {circleContent}
                  </span>
                  <span className="sr-only">{status}</span>
                </>
              )}

              {step.label && (
                <span className={styles.label} aria-hidden="true">
                  {step.label}
                  {state === 'skipped' && <span className={styles.skipNote}>Not Needed</span>}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
