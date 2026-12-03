import type { Metadata } from 'next';
import ConfirmLink, { type ConfirmState } from './confirm-link';

export const metadata: Metadata = { title: 'Confirm', robots: { index: false } };

/**
 * Where an emailed sign-up, password reset or email change link lands (via `/api/auth/callback`,
 * which never verifies on GET). It names the account the link is for and the account signed in
 * now, and only the Continue button completes it: opening a link can never swap a signed-in
 * member into someone else's account.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  return (
    <ConfirmLink
      tokenHash={one(params.token_hash)}
      type={one(params.type)}
      email={one(params.email).replace(/ /g, '+')}
      state={
        one(params.state) === 'mismatch' || one(params.state) === 'expired'
          ? (one(params.state) as ConfirmState)
          : null
      }
    />
  );
}
