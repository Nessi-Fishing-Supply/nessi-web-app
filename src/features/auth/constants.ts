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
