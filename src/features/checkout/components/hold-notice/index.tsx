'use client';

import { useEffect, useRef, useState } from 'react';
import { HiOutlineClock } from 'react-icons/hi';
import { formatHoldRemaining } from '@/features/checkout/utils/problem-copy';
import { holdExplanation } from '@/features/checkout/utils/hold-copy';
import styles from './hold-notice.module.scss';

interface HoldNoticeProps {
  /** ISO time the inventory hold lapses. */
  expiresAt: string;
  onExpired: () => void;
  /** Which step the buyer is on: the pay step says why the timer just grew. */
  step: 'address' | 'review' | 'pay';
}

/**
 * "These are held for you" — the reservation made visible. The countdown is a `role="timer"`,
 * which is not live by default, so it never chatters at a screen reader every second; the
 * sentence around it says what happens when it reaches zero.
 */
export default function HoldNotice({ expiresAt, onExpired, step }: HoldNoticeProps) {
  const deadline = new Date(expiresAt).getTime();
  const [remaining, setRemaining] = useState(() => deadline - Date.now());
  const fired = useRef(false);

  useEffect(() => {
    fired.current = false;
    const tick = () => {
      const left = deadline - Date.now();
      setRemaining(left);
      if (left <= 0 && !fired.current) {
        fired.current = true;
        onExpired();
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [deadline, onExpired]);

  const urgent = remaining <= 2 * 60_000;

  return (
    <div className={`${styles.notice} ${urgent ? styles.urgent : ''}`}>
      <HiOutlineClock className={styles.icon} aria-hidden="true" />
      <p className={styles.text}>
        <strong>
          Held for you for{' '}
          <span role="timer" aria-label="Time left on your hold" className={styles.timer}>
            {formatHoldRemaining(remaining)}
          </span>
        </strong>
        <span>{holdExplanation(step)}</span>
      </p>
    </div>
  );
}
