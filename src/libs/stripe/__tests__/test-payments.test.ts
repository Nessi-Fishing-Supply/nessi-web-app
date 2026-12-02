import { describe, expect, it } from 'vitest';
import {
  createInMemoryTestLedger,
  createTestPaymentGateway,
  isTestPaymentGateway,
  recordTestTransfer,
  TEST_ID_PREFIX,
} from '../test-payments';

function setup() {
  const ledger = createInMemoryTestLedger();
  const gateway = createTestPaymentGateway(ledger);
  const create = (key = 'k1', amountCents = 5000) =>
    gateway.createPaymentIntent({
      amountCents,
      idempotencyKey: key,
      metadata: { checkout_id: 'co-1' },
    });
  return { ledger, gateway, create };
}

describe('test payment gateway', () => {
  it('identifies itself as the test gateway', () => {
    expect(isTestPaymentGateway(setup().gateway)).toBe(true);
  });

  it('creates a test-prefixed PaymentIntent awaiting payment, once per idempotency key', async () => {
    const { create, ledger } = setup();
    const first = await create();
    const again = await create();

    expect(first.id.startsWith(`${TEST_ID_PREFIX.paymentIntent}`)).toBe(true);
    expect(first.status).toBe('requires_payment_method');
    expect(first.amountCents).toBe(5000);
    expect(again.id).toBe(first.id);
    expect(ledger.rows()).toHaveLength(1);
  });

  it('succeeds on the succeed outcome', async () => {
    const { gateway, create } = setup();
    const pi = await create();
    const result = await gateway.confirm(pi.id, 'succeed');
    expect(result.status).toBe('succeeded');
    expect((await gateway.retrievePaymentIntent(pi.id)).status).toBe('succeeded');
  });

  it('declines without moving the intent, so it can be paid again', async () => {
    const { gateway, create } = setup();
    const pi = await create();
    const result = await gateway.confirm(pi.id, 'decline');
    expect(result.status).toBe('requires_payment_method');
    expect(result.declineMessage).toMatch(/declined/i);
    expect((await gateway.confirm(pi.id, 'succeed')).status).toBe('succeeded');
  });

  it('asks for authentication first, then succeeds once it is completed', async () => {
    const { gateway, create } = setup();
    const pi = await create();
    expect((await gateway.confirm(pi.id, 'authenticate')).status).toBe('requires_action');
    expect((await gateway.confirm(pi.id, 'complete_authentication')).status).toBe('succeeded');
  });

  it('will not complete an authentication nobody asked for', async () => {
    const { gateway, create } = setup();
    const pi = await create();
    await expect(gateway.confirm(pi.id, 'complete_authentication')).rejects.toThrow();
  });

  it('treats a repeat succeed on a succeeded intent as a no-op', async () => {
    const { gateway, create } = setup();
    const pi = await create();
    await gateway.confirm(pi.id, 'succeed');
    expect((await gateway.confirm(pi.id, 'succeed')).status).toBe('succeeded');
  });

  it('cancels only a cancelable intent', async () => {
    const { gateway, create } = setup();
    const open = await create('a');
    await gateway.cancelPaymentIntent(open.id);
    expect((await gateway.retrievePaymentIntent(open.id)).status).toBe('canceled');

    const paid = await create('b');
    await gateway.confirm(paid.id, 'succeed');
    await gateway.cancelPaymentIntent(paid.id);
    expect((await gateway.retrievePaymentIntent(paid.id)).status).toBe('succeeded');
  });

  it('records a refund instead of sending one, once per idempotency key', async () => {
    const { gateway, create, ledger } = setup();
    const pi = await create();
    const input = {
      paymentIntentId: pi.id,
      amountCents: 1200,
      idempotencyKey: `refund:${pi.id}:l1`,
      metadata: { listing_id: 'l1' },
    };
    const first = await gateway.refund(input);
    const again = await gateway.refund(input);

    expect(first.id.startsWith(TEST_ID_PREFIX.refund)).toBe(true);
    expect(again.id).toBe(first.id);
    const refunds = ledger.rows().filter((r) => r.kind === 'refund');
    expect(refunds).toEqual([
      expect.objectContaining({ amountCents: 1200, paymentIntentId: pi.id }),
    ]);
  });

  it('throws on an unknown intent', async () => {
    await expect(setup().gateway.retrievePaymentIntent('test_pi_missing')).rejects.toThrow();
  });
});

describe('recordTestTransfer', () => {
  it('records a test transfer once per idempotency key', async () => {
    const ledger = createInMemoryTestLedger();
    const input = {
      orderId: 'o1',
      paymentIntentId: 'test_pi_1',
      amountCents: 4500,
      destination: 'acct_1',
      idempotencyKey: 'order-release:o1',
    };
    const first = await recordTestTransfer(ledger, input);
    const again = await recordTestTransfer(ledger, input);

    expect(first.id.startsWith(TEST_ID_PREFIX.transfer)).toBe(true);
    expect(again.id).toBe(first.id);
    expect(ledger.rows()).toEqual([
      expect.objectContaining({
        kind: 'transfer',
        amountCents: 4500,
        paymentIntentId: 'test_pi_1',
        metadata: expect.objectContaining({ order_id: 'o1', destination: 'acct_1' }),
      }),
    ]);
  });
});
