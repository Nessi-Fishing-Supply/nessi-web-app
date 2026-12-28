'use client';

import { useEffect, useRef } from 'react';

import styles from './wizard-error-summary.module.scss';

/**
 * What stopped Next, said once and out loud. Each problem is also marked on its own field, and the
 * wizard moves focus to the first of them; this is the announcement and the at-a-glance list.
 *
 * `failure` is the other kind: a save that did not go through, with no field to point at. It is
 * scrolled into view, because the button that caused it can be a screen away: said at the foot of
 * the page, a refused save looked exactly like one that worked.
 */
export default function WizardErrorSummary({
  id,
  errors,
  failure = null,
}: {
  id: string;
  errors: Record<string, string>;
  failure?: string | null;
}) {
  const failureRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (failure) failureRef.current?.scrollIntoView({ block: 'center' });
  }, [failure]);

  const messages = [...new Set(Object.values(errors))];
  if (messages.length === 0) {
    if (!failure) return null;
    return (
      <div ref={failureRef} className={styles.summary} role="alert">
        <p className={styles.heading}>{failure}</p>
      </div>
    );
  }
  const headingId = `${id}-heading`;

  return (
    <div className={styles.summary} role="alert" aria-labelledby={headingId}>
      <p id={headingId} className={styles.heading}>
        {messages.length === 1
          ? 'Fix This to Continue'
          : `Fix These ${messages.length} to Continue`}
      </p>
      <ul className={styles.list}>
        {messages.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </div>
  );
}
