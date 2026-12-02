'use client';

import Link from 'next/link';
import { Button } from '@/components/controls';
import { useAuth } from '@/features/auth/context';
import styles from './confirm.module.scss';

const COPY = {
  signup: { title: 'Confirm your account', action: 'Confirm and sign in' },
  recovery: { title: 'Reset your password', action: 'Continue to a new password' },
  email_change: { title: 'Confirm your new email', action: 'Confirm email change' },
} as const;

type LinkType = keyof typeof COPY;

export default function ConfirmLink({
  tokenHash,
  type,
  email,
}: {
  tokenHash: string;
  type: string;
  email: string;
}) {
  const { user, isLoading } = useAuth();

  if (!tokenHash || !(type in COPY) || !email) {
    return (
      <div className={styles.container}>
        <section className={styles.panel}>
          <h1>This link doesn’t work</h1>
          <p>
            It may be incomplete or out of date. Ask for a new one, or use the code in the email.
          </p>
          <Link href="/" className={styles.homeLink}>
            Go to Nessi
          </Link>
        </section>
      </div>
    );
  }

  const copy = COPY[type as LinkType];
  const signedInAs = user?.email ?? null;
  const someoneElse =
    !isLoading && signedInAs !== null && signedInAs.toLowerCase() !== email.toLowerCase();

  return (
    <div className={styles.container}>
      <section className={styles.panel} aria-labelledby="confirm-title">
        <h1 id="confirm-title">{copy.title}</h1>
        <p>
          This link is for <strong className={styles.account}>{email}</strong>.
        </p>

        {someoneElse && type !== 'email_change' && (
          <p className={styles.notice} role="status">
            You’re signed in as <strong className={styles.account}>{signedInAs}</strong>. Continuing
            signs you out of that account and into {email}.
          </p>
        )}
        {someoneElse && type === 'email_change' && (
          <p className={styles.notice} role="status">
            You’re signed in as <strong className={styles.account}>{signedInAs}</strong>. Sign in as{' '}
            {email} to confirm this change.
          </p>
        )}

        <form method="post" action="/api/auth/callback" className={styles.form}>
          <input type="hidden" name="token_hash" value={tokenHash} />
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="email" value={email} />
          <Button
            type="submit"
            fullWidth
            disabled={isLoading || (someoneElse && type === 'email_change')}
          >
            {copy.action}
          </Button>
        </form>

        <p className={styles.footnote}>
          Not you? <Link href="/">Leave this page</Link> and nothing changes.
        </p>
      </section>
    </div>
  );
}
