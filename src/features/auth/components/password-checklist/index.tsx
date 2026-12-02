'use client';

import { useWatch } from 'react-hook-form';
import { HiCheck } from 'react-icons/hi';
import { passwordRuleStatus } from '@/features/auth/utils/password-rules';
import styles from './password-checklist.module.scss';

interface PasswordChecklistProps {
  /** The react-hook-form field holding the password. */
  name: string;
  /** Pass to the password Input's `helperText`-free `aria-describedby` via this id. */
  id: string;
}

/**
 * The password rules as a compact two-column checklist under the field. Each rule reads quietly
 * until it is met, then takes a check — no meter, no red, because an unfinished password is not
 * an error until the member submits it.
 */
export default function PasswordChecklist({ name, id }: PasswordChecklistProps) {
  const password = (useWatch({ name }) as string | undefined) ?? '';
  const rules = passwordRuleStatus(password);
  const headingId = `${id}-heading`;

  return (
    <div className={styles.checklist} id={id}>
      <p id={headingId} className="sr-only">
        Password must have
      </p>
      <ul className={styles.rules} aria-labelledby={headingId}>
        {rules.map((rule) => (
          <li key={rule.id} className={rule.met ? styles.met : styles.rule}>
            <span className={styles.mark} aria-hidden="true">
              {rule.met && <HiCheck />}
            </span>
            <span>{rule.label}</span>
            {rule.met && <span className="sr-only"> (done)</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
