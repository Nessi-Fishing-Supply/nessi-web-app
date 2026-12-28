'use client';

import styles from './wizard-error-summary.module.scss';

/**
 * What stopped Next, said once and out loud. Each problem is also marked on its own field, and the
 * wizard moves focus to the first of them; this is the announcement and the at-a-glance list.
 */
export default function WizardErrorSummary({
  id,
  errors,
}: {
  id: string;
  errors: Record<string, string>;
}) {
  const messages = [...new Set(Object.values(errors))];
  if (messages.length === 0) return null;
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
