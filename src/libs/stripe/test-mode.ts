/**
 * The local test-payments switch: `NESSI_TEST_PAYMENTS=1`, read on the server only.
 *
 * With it on, checkout offers a "Test payment" instead of the Stripe card form, and every refund
 * and seller transfer is recorded in `public.test_payments` instead of being sent to Stripe. It
 * exists so the buy → ship → release → review journey can be walked on a machine with no Stripe
 * account (see `src/features/checkout/AGENTS.md`).
 *
 * It is refused — with one loud server log line — wherever real money could be involved:
 * a Vercel production deployment (`VERCEL_ENV=production`), or a Stripe secret key that is not a
 * test key (`sk_live_…`, a restricted `rk_live_…`, or anything other than `sk_test_` / `rk_test_`). It deliberately does NOT look at `NODE_ENV`: `next start` sets that to
 * `production` on a laptop too, and that is exactly where the switch is used.
 *
 * Never mirror it into a `NEXT_PUBLIC_` variable. The browser learns the mode from the checkout
 * API's response (`PaymentStartResponse.mode`).
 */

type Env = Record<string, string | undefined>;

let warned = false;

export function isTestPaymentsEnabled(env: Env = process.env): boolean {
  if (env.NESSI_TEST_PAYMENTS !== '1') return false;

  // No key at all is fine (the usual laptop setup); a key must be a test key, secret or
  // restricted. A live key of either kind (`sk_live_`, `rk_live_`) or anything unrecognized
  // refuses the switch: when in doubt, real payments only.
  const key = env.STRIPE_SECRET_KEY ?? '';
  const refusal =
    env.VERCEL_ENV === 'production'
      ? 'VERCEL_ENV is production'
      : key !== '' && !/^(sk|rk)_test_/.test(key)
        ? 'the configured Stripe secret key is not a test key (sk_test_ or rk_test_)'
        : null;

  if (refusal) {
    if (!warned) {
      warned = true;
      console.error(
        `\n!!! NESSI_TEST_PAYMENTS=1 IGNORED: ${refusal}. Test payments are off; real payments only. !!!\n`,
      );
    }
    return false;
  }
  return true;
}

/** Tests only: let the once-only warning fire again. */
export function resetTestPaymentsWarningForTests(): void {
  warned = false;
}
