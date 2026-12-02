import { afterEach, describe, expect, it, vi } from 'vitest';
import { isTestPaymentsEnabled, resetTestPaymentsWarningForTests } from '../test-mode';

const on = { NESSI_TEST_PAYMENTS: '1' };

describe('isTestPaymentsEnabled', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetTestPaymentsWarningForTests();
  });

  it('is off unless the switch is exactly "1"', () => {
    expect(isTestPaymentsEnabled({})).toBe(false);
    expect(isTestPaymentsEnabled({ NESSI_TEST_PAYMENTS: 'true' })).toBe(false);
    expect(isTestPaymentsEnabled({ NESSI_TEST_PAYMENTS: '0' })).toBe(false);
  });

  it('is on with the switch, without Stripe keys and under next start (NODE_ENV=production)', () => {
    expect(isTestPaymentsEnabled({ ...on, NODE_ENV: 'production' })).toBe(true);
  });

  it('is on beside a Stripe test key', () => {
    expect(isTestPaymentsEnabled({ ...on, STRIPE_SECRET_KEY: 'sk_test_abc' })).toBe(true);
  });

  it('is ignored on a Vercel production deployment, with one loud warning', () => {
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
    const env = { ...on, VERCEL_ENV: 'production' };

    expect(isTestPaymentsEnabled(env)).toBe(false);
    expect(isTestPaymentsEnabled(env)).toBe(false);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toMatch(/NESSI_TEST_PAYMENTS.*IGNORED/);
  });

  it('is ignored when a live Stripe secret key is configured, with one loud warning', () => {
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
    const env = { ...on, STRIPE_SECRET_KEY: 'sk_live_abc' };

    expect(isTestPaymentsEnabled(env)).toBe(false);
    expect(isTestPaymentsEnabled(env)).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('is ignored beside a restricted live key, or any key that is not a test key', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const key of ['rk_live_abc', 'pk_live_abc', 'sk_abc', 'whatever', ' sk_live_abc']) {
      resetTestPaymentsWarningForTests();
      expect(isTestPaymentsEnabled({ ...on, STRIPE_SECRET_KEY: key })).toBe(false);
    }
  });

  it('is on beside a restricted test key', () => {
    expect(isTestPaymentsEnabled({ ...on, STRIPE_SECRET_KEY: 'rk_test_abc' })).toBe(true);
  });

  it('says nothing when the switch is off', () => {
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(
      isTestPaymentsEnabled({ VERCEL_ENV: 'production', STRIPE_SECRET_KEY: 'sk_live_x' }),
    ).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it('reads process.env by default', () => {
    vi.stubEnv('NESSI_TEST_PAYMENTS', '1');
    vi.stubEnv('VERCEL_ENV', '');
    vi.stubEnv('STRIPE_SECRET_KEY', '');
    expect(isTestPaymentsEnabled()).toBe(true);
    vi.unstubAllEnvs();
  });
});
