/**
 * Proves SB-B4 against the local stack: register (through the real route handler), read the
 * mail catcher, enter the code, sign in; then reset the password by code and by link.
 *
 * Run from the repo root:
 *   pnpm tsx --env-file=.env.local scripts/prove-auth-email.ts
 */
import { createClient } from '@supabase/supabase-js';
import { POST as register } from '@/app/api/auth/register/route';
import { createAdminClient } from '@/libs/supabase/admin';
import { TERMS_VERSION } from '@/features/auth/constants';

const MAILPIT = 'http://127.0.0.1:54424';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL!;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

function anon() {
  return createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

function check(cond: unknown, label: string) {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`);
  if (!cond) process.exitCode = 1;
}

async function latestMail(to: string, subject: string, after: number) {
  for (let i = 0; i < 20; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
    const { messages } = (await res.json()) as {
      messages: Array<{ ID: string; Subject: string; Created: string }>;
    };
    const hit = messages.find(
      (m) => m.Subject === subject && new Date(m.Created).getTime() >= after - 2000,
    );
    if (hit) {
      const full = (await (await fetch(`${MAILPIT}/api/v1/message/${hit.ID}`)).json()) as {
        HTML: string;
      };
      const code = full.HTML.match(/>(\d{8})</)?.[1] ?? null;
      const link = full.HTML.match(/href="([^"]*token_hash[^"]*)"/)?.[1]?.replace(/&amp;/g, '&');
      return { code, link: link ?? null };
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}

async function main() {
  const email = `b4-proof-${Date.now()}@nessi.test`;
  const password = 'Str0ngPass1';
  console.log(`Throwaway: ${email}   APP_URL: ${APP_URL}`);

  // ── Sign-up ─────────────────────────────────────────────────────────────────────────────
  const t0 = Date.now();
  const res = await register(
    new Request('http://local/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        firstName: 'Proof',
        lastName: 'Member',
        email,
        password,
        terms: true,
      }),
    }),
  );
  const body = await res.json();
  check(
    res.status === 201 && body.needsVerification === true,
    `register → 201 needsVerification (${JSON.stringify(body)})`,
  );

  const signInBefore = await anon().auth.signInWithPassword({ email, password });
  check(!!signInBefore.error, `sign-in refused before confirming (${signInBefore.error?.message})`);

  const signupMail = await latestMail(email, 'Your Nessi code', t0);
  check(
    signupMail?.code,
    `confirmation email in Mailpit with an 8-digit code (${signupMail?.code})`,
  );
  check(
    signupMail?.link?.startsWith(`${APP_URL}/api/auth/callback?token_hash=`),
    `its link points at NEXT_PUBLIC_APP_URL (${signupMail?.link?.slice(0, 60)}…)`,
  );

  const verified = await anon().auth.verifyOtp({ email, token: signupMail!.code!, type: 'signup' });
  check(!verified.error && verified.data.session, 'verifyOtp(signup) with the code → session');

  const signIn = await anon().auth.signInWithPassword({ email, password });
  check(!signIn.error && signIn.data.session, 'sign in with email + password');

  const admin = createAdminClient();
  const userId = signIn.data.user!.id;
  const { data: member } = await admin
    .from('members')
    .select('terms_accepted_at, terms_version')
    .eq('id', userId)
    .single();
  check(
    member?.terms_version === TERMS_VERSION && member?.terms_accepted_at,
    `terms acceptance recorded (${member?.terms_version} at ${member?.terms_accepted_at})`,
  );

  // ── Password reset by code ──────────────────────────────────────────────────────────────
  const t1 = Date.now();
  const client = anon();
  await client.auth.resetPasswordForEmail(email, { redirectTo: `${APP_URL}/api/auth/callback` });
  const resetMail = await latestMail(email, 'Reset your Nessi password', t1);
  check(resetMail?.code, `reset email in Mailpit with an 8-digit code (${resetMail?.code})`);
  check(
    resetMail?.link?.startsWith(`${APP_URL}/api/auth/callback?token_hash=`) &&
      resetMail.link.includes('type=recovery'),
    `its link points at NEXT_PUBLIC_APP_URL callback, type=recovery`,
  );
  const recovered = await client.auth.verifyOtp({
    email,
    token: resetMail!.code!,
    type: 'recovery',
  });
  check(!recovered.error && recovered.data.session, 'verifyOtp(recovery) with the code → session');
  const newPassword = 'N3wPassword9';
  const updated = await client.auth.updateUser({ password: newPassword });
  check(!updated.error, 'updateUser(password)');
  const signIn2 = await anon().auth.signInWithPassword({ email, password: newPassword });
  check(!signIn2.error, 'sign in with the new password');

  // ── Password reset by link (what /api/auth/callback does with token_hash) ───────────────
  await new Promise((r) => setTimeout(r, 1200)); // max_frequency = 1s
  const t2 = Date.now();
  await anon().auth.resetPasswordForEmail(email, { redirectTo: `${APP_URL}/api/auth/callback` });
  const linkMail = await latestMail(email, 'Reset your Nessi password', t2);
  const tokenHash = linkMail?.link ? new URL(linkMail.link).searchParams.get('token_hash') : null;
  const byLink = await anon().auth.verifyOtp({ token_hash: tokenHash!, type: 'recovery' });
  check(!byLink.error && byLink.data.session, 'the link’s token_hash verifies (callback path)');

  // Clean up the throwaway.
  await admin.auth.admin.deleteUser(userId);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
