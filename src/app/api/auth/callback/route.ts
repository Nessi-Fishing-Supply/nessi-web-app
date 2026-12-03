import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';

/**
 * Where the fallback link in every auth email lands (`supabase/templates/*.html`).
 *
 * Only the three flows that send a link: sign-up confirmation, password recovery and email change.
 * Nothing in the app uses magic links, invites by Supabase email or OAuth, so those are refused.
 *
 * A link never signs anyone in by being opened. GET only forwards to `/auth/confirm`, which says
 * which account the link is for (and which account is signed in now) and asks to continue; the
 * Continue button POSTs back here. That stops login CSRF — a link or a page that silently signs
 * a member into somebody else's account (whose purchases, messages and addresses they would then
 * be typing into):
 *   - GET has no side effect;
 *   - POST is accepted only from this site (`Origin` must be ours), so another site cannot
 *     auto-submit it;
 *   - the account verified must be the account the page named, or the new session is signed out.
 */

const LINK_TYPES = ['signup', 'recovery', 'email_change'] as const;
type LinkType = (typeof LINK_TYPES)[number];

const headers = { 'Cache-Control': 'private, no-store' };

function isLinkType(value: string | null): value is LinkType {
  return LINK_TYPES.includes(value as LinkType);
}

function fail(origin: string) {
  return NextResponse.redirect(`${origin}/?auth_error=true`, { status: 303, headers });
}

// Open the confirm page for a sign-up, password reset or email change link
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');

  if (!tokenHash || !isLinkType(type)) {
    console.error('Auth callback: unsupported link', { type, hasToken: Boolean(tokenHash) });
    return fail(origin);
  }

  const confirm = new URL('/auth/confirm', origin);
  confirm.searchParams.set('token_hash', tokenHash);
  confirm.searchParams.set('type', type);
  const email = searchParams.get('email');
  if (email) confirm.searchParams.set('email', email);
  return NextResponse.redirect(confirm, { headers });
}

/** Back to the confirm page in one of its states, keeping the token only when it is unspent. */
function toConfirm(
  origin: string,
  state: 'mismatch' | 'expired' | 'ask',
  type: LinkType,
  { tokenHash, email }: { tokenHash?: string; email?: string },
) {
  const url = new URL('/auth/confirm', origin);
  if (tokenHash) url.searchParams.set('token_hash', tokenHash);
  url.searchParams.set('type', type);
  if (email) url.searchParams.set('email', email);
  if (state !== 'ask') url.searchParams.set('state', state);
  return NextResponse.redirect(url, { status: 303, headers });
}

/**
 * Whether `email` is the account an unspent token belongs to, asked before the token is spent:
 * 'match', 'mismatch', 'unknown' (expired, used or never issued), or 'unavailable' when the check
 * itself cannot run (the check after verifying still guards that case).
 */
async function linkEmailCheck(tokenHash: string, email: string) {
  try {
    const { data, error } = await createAdminClient().rpc('auth_link_email_matches', {
      p_token_hash: tokenHash,
      p_email: email,
    });
    if (error || typeof data !== 'string') return 'unavailable';
    return data as 'match' | 'mismatch' | 'unknown';
  } catch {
    return 'unavailable';
  }
}

/** A `+` in an address can reach us as a space when a mail client re-encodes the link. */
const cleanEmail = (value: FormDataEntryValue | null | undefined) =>
  String(value ?? '')
    .trim()
    .replace(/ /g, '+')
    .toLowerCase();

// Confirm an emailed account link once the member chooses to continue
export async function POST(request: Request) {
  const { origin } = new URL(request.url);

  // Same-site only: a form on another site cannot sign a visitor into the account its link names.
  if (request.headers.get('origin') !== origin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers });
  }

  const form = await request.formData().catch(() => null);
  const tokenHash = form?.get('token_hash');
  const type = form?.get('type');
  // `email` is the address the link named; `entered_email` the one a member typed because the
  // link named none (links sent before the templates carried it). Either way the token must be
  // that account's before it is spent.
  const linkEmail = cleanEmail(form?.get('email'));
  const enteredEmail = cleanEmail(form?.get('entered_email'));
  const email = linkEmail || enteredEmail;
  if (
    typeof tokenHash !== 'string' ||
    !tokenHash ||
    typeof type !== 'string' ||
    !isLinkType(type)
  ) {
    return fail(origin);
  }

  const supabase = await createClient();

  // An email change belongs to the account that asked for it, and that account is signed in.
  if (type === 'email_change') {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email || !email || user.email.toLowerCase() !== email) return fail(origin);
  } else {
    // No address yet: ask for it. Nothing is verified without one.
    if (!email) return toConfirm(origin, 'ask', type, { tokenHash });

    const check = await linkEmailCheck(tokenHash, email);
    if (check === 'mismatch') {
      // Not this account's link. The token is untouched, so the member can correct a typo.
      return toConfirm(origin, 'mismatch', type, {
        tokenHash,
        email: linkEmail || undefined,
      });
    }
    if (check === 'unknown') {
      return toConfirm(origin, 'expired', type, { email });
    }
  }

  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: type as EmailOtpType,
  });
  if (error) {
    console.error('Auth callback error (verifyOtp):', { type, error: error.message });
    return type === 'email_change'
      ? fail(origin)
      : toConfirm(origin, 'expired', type, { email: email || undefined });
  }

  // The session must be the account the page named. A link for some other account that got past
  // the check above is undone rather than left signed in.
  if (type !== 'email_change') {
    const verified = data.user?.email?.toLowerCase() ?? '';
    if (!email || verified !== email) {
      await supabase.auth.signOut();
      return toConfirm(origin, 'expired', type, {});
    }
  }

  if (type === 'recovery') {
    return NextResponse.redirect(`${origin}/auth/reset-password?step=password`, {
      status: 303,
      headers,
    });
  }
  return NextResponse.redirect(`${origin}/?verified=true`, { status: 303, headers });
}
