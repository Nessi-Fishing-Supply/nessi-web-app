/**
 * Number of digits in the one-time codes Supabase emails for signup, password
 * recovery, and email change.
 *
 * This MUST match the hosted Supabase project's setting under
 * Authentication → Email → "Email OTP Length" (and `[auth.email] otp_length` in
 * `supabase/config.toml` for the local stack). The UI renders one box per digit
 * and auto-submits once every box is filled, so a mismatch makes every code
 * impossible to enter.
 */
export const OTP_LENGTH = 8;

/**
 * The terms a new member accepts at sign-up, recorded on `members.terms_version` with
 * `terms_accepted_at`. It names the draft date shown on `/terms` and `/privacy` (their
 * `DRAFT_DATE`); bump it whenever either page changes in substance.
 */
export const TERMS_VERSION = 'draft-2026-12-02';

/** Where links in auth emails land: the callback verifies the token and routes on from there. */
export function authCallbackUrl(): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/$/, '');
  return `${base}/api/auth/callback`;
}
