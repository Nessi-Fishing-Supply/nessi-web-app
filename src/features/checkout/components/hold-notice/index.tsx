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

  // The timer is deliberately silent, so the two moments that matter are spoken once each in a
  // persistent polite region, with how to keep the items (audit A-M8). A new deadline (the pay
  // step's extension) re-arms both.
  const [warning, setWarning] = useState('');
  const spoken = useRef<{ deadline: number; at: Set<number> }>({ deadline, at: new Set() });
  const keep =
    step === 'pay' ? 'Pay now to keep them.' : 'Continue to payment to add 10 more minutes.';
  const threshold =
    remaining <= 0 ? null : remaining <= 30_000 ? 30 : remaining <= 120_000 ? 120 : null;
  useEffect(() => {
    if (spoken.current.deadline !== deadline) spoken.current = { deadline, at: new Set() };
    if (threshold === null || spoken.current.at.has(threshold)) return;
    spoken.current.at.add(threshold);
    setWarning(
      threshold === 30
        ? `Your items are held for 30 more seconds. ${keep}`
        : `Your items are held for 2 more minutes. ${keep}`,
    );
  }, [threshold, keep, deadline]);

  return (
    // Top of checkout: the phone toast stack starts below it (ToastProvider, PAGE_TOP_BANNER_ATTR).
    <div className={`${styles.notice} ${urgent ? styles.urgent : ''}`} data-page-top-banner="">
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
      <p className="sr-only" aria-live="polite" data-testid="hold-warning">
        {warning}
      </p>
    </div>
  );
}
