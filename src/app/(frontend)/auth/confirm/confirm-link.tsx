'use client';

import { useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Button from '@/components/controls/button';
import { useAuth } from '@/features/auth/context';
import { resendVerification, sendResetCode, verifyOtp } from '@/features/auth/services/auth';
import styles from './confirm.module.scss';

const COPY = {
  signup: { title: 'Confirm Your Account', action: 'Confirm and Sign In' },
  recovery: { title: 'Reset Your Password', action: 'Continue to a New Password' },
  email_change: { title: 'Confirm Your New Email', action: 'Confirm Email Change' },
} as const;

type LinkType = keyof typeof COPY;

/** What /api/auth/callback sent back: the address did not match, or the link is spent. */
export type ConfirmState = 'mismatch' | 'expired' | null;

const isLinkType = (type: string): type is LinkType => type in COPY;

export default function ConfirmLink({
  tokenHash,
  type,
  email,
  state = null,
}: {
  tokenHash: string;
  type: string;
  email: string;
  state?: ConfirmState;
}) {
  const { user, isLoading } = useAuth();
  const linkType = isLinkType(type) ? type : null;

  // Spent, expired, or not a link at all: never a dead end. A new link, or the code.
  if (state === 'expired' || !tokenHash || !linkType) {
    return (
      <div className={styles.container}>
        <section className={styles.panel} aria-labelledby="confirm-title">
          <h1 id="confirm-title">
            {state === 'expired' ? 'This link has expired' : 'This link doesn’t work'}
          </h1>
          <p>
            {state === 'expired'
              ? 'It may have been used already, or be more than an hour old. Get a new one, or use the code from the email.'
              : 'It may be incomplete. Get a new one, or use the code from the email.'}
          </p>
          <NewLinkOrCode type={linkType} email={email} />
        </section>
      </div>
    );
  }

  const copy = COPY[linkType];

  // A link with no address (sent before the templates carried one), or one whose address did not
  // match its account: ask which address it was sent to. The server checks it against the token
  // before spending it, so a wrong address can be corrected.
  if (!email || state === 'mismatch') {
    return (
      <div className={styles.container}>
        <section className={styles.panel} aria-labelledby="confirm-title">
          <h1 id="confirm-title">{copy.title}</h1>
          <p>Enter the email address this link was sent to, so we know it’s your account.</p>
          <EmailForm
            tokenHash={tokenHash}
            type={linkType}
            action={copy.action}
            mismatch={state === 'mismatch'}
          />
          <NewLinkOrCode type={linkType} email="" secondary />
        </section>
      </div>
    );
  }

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

        {someoneElse && linkType !== 'email_change' && (
          <p className={styles.notice} role="status">
            You’re signed in as <strong className={styles.account}>{signedInAs}</strong>. Continuing
            signs you out of that account and into {email}.
          </p>
        )}
        {someoneElse && linkType === 'email_change' && (
          <p className={styles.notice} role="status">
            You’re signed in as <strong className={styles.account}>{signedInAs}</strong>. Sign in as{' '}
            {email} to confirm this change.
          </p>
        )}

        <form method="post" action="/api/auth/callback" className={styles.form}>
          <input type="hidden" name="token_hash" value={tokenHash} />
          <input type="hidden" name="type" value={linkType} />
          <input type="hidden" name="email" value={email} />
          <Button
            type="submit"
            fullWidth
            disabled={isLoading || (someoneElse && linkType === 'email_change')}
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

function EmailForm({
  tokenHash,
  type,
  action,
  mismatch,
}: {
  tokenHash: string;
  type: LinkType;
  action: string;
  mismatch: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <form method="post" action="/api/auth/callback" className={styles.form}>
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <div className={styles.field}>
        <label htmlFor={id} className={styles.label}>
          Email Address
        </label>
        <input
          id={id}
          name="entered_email"
          type="email"
          autoComplete="email"
          required
          aria-required="true"
          aria-invalid={mismatch ? 'true' : 'false'}
          aria-describedby={mismatch ? errorId : undefined}
          className={styles.input}
        />
        {mismatch && (
          <p id={errorId} className={styles.error} role="alert">
            That isn’t the address this link was sent to. Check it and try again, or get a new link
            below.
          </p>
        )}
      </div>
      <Button type="submit" fullWidth>
        {action}
      </Button>
    </form>
  );
}

/**
 * The two ways forward when a link cannot be used: send a new one to the address, or type the
 * code from the email. An email change is redone from account settings.
 */
function NewLinkOrCode({
  type,
  email,
  secondary = false,
}: {
  type: LinkType | null;
  email: string;
  secondary?: boolean;
}) {
  const router = useRouter();
  const emailId = useId();
  const codeId = useId();
  const [address, setAddress] = useState(email);
  const [code, setCode] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showCode, setShowCode] = useState(false);

  if (type === 'email_change') {
    return (
      <p className={styles.footnote}>
        Start the change again from <Link href="/dashboard/account">Account Settings</Link>; we’ll
        send a new code and link to the new address.
      </p>
    );
  }

  async function sendNewLink(event: FormEvent) {
    event.preventDefault();
    if (!type || !address.trim()) return;
    setBusy(true);
    setError(null);
    try {
      if (type === 'signup') await resendVerification({ email: address.trim() });
      else await sendResetCode({ email: address.trim() });
      setSent(address.trim());
      setShowCode(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That didn’t send. Try again in a minute.');
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(event: FormEvent) {
    event.preventDefault();
    if (!type || !address.trim() || !code.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await verifyOtp({ email: address.trim(), token: code.trim(), type });
      router.push(type === 'recovery' ? '/auth/reset-password?step=password' : '/?verified=true');
    } catch {
      setError('That code didn’t work. Check it, or send a new link.');
      setBusy(false);
    }
  }

  // Without a link type there is nothing to resend; both journeys still have a way in.
  if (!type) {
    return (
      <p className={styles.footnote}>
        <Link href="/?login=true">Sign in</Link> or{' '}
        <Link href="/auth/reset-password">reset your password</Link> to get a new code.
      </p>
    );
  }

  return (
    <div className={secondary ? styles.secondary : undefined}>
      {secondary && <h2 className={styles.subtitle}>Link not working?</h2>}
      <form onSubmit={sendNewLink} className={styles.form}>
        <div className={styles.field}>
          <label htmlFor={emailId} className={styles.label}>
            Email Address
          </label>
          <input
            id={emailId}
            type="email"
            autoComplete="email"
            required
            aria-required="true"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className={styles.input}
          />
        </div>
        <Button type="submit" variant={secondary ? 'ghost' : 'primary'} fullWidth loading={busy}>
          Send Me a New Link
        </Button>
      </form>
      {sent && (
        <p className={styles.notice} role="status">
          We sent a new link to <strong className={styles.account}>{sent}</strong>. It has a code
          too, if you’d rather type it here.
        </p>
      )}

      {showCode ? (
        <form onSubmit={submitCode} className={styles.form}>
          <div className={styles.field}>
            <label htmlFor={codeId} className={styles.label}>
              Code from the Email
            </label>
            <input
              id={codeId}
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              aria-required="true"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))}
              className={styles.input}
            />
          </div>
          <Button type="submit" variant="ghost" fullWidth loading={busy}>
            {type === 'recovery' ? 'Use the Code' : 'Confirm with the Code'}
          </Button>
        </form>
      ) : (
        <button type="button" className={styles.textButton} onClick={() => setShowCode(true)}>
          Use the Code from the Email Instead
        </button>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
