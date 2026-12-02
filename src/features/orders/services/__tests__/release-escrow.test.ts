import { describe, expect, it, vi } from 'vitest';
import {
  RELEASE_CLAIM_STALE_MS,
  TEST_UNCONNECTED_DESTINATION,
  releaseOrderEscrow,
  type EscrowReleaseStore,
  type ReleasableOrder,
  type SellerTransfer,
} from '../release-escrow';

const NOW = new Date('2026-12-02T12:00:00Z');

type Row = ReleasableOrder & { release_claimed_at: string | null; escrow_status: string };

function order(overrides: Partial<Row> = {}): Row {
  return {
    id: 'order-1',
    status: 'delivered',
    escrow_status: 'held',
    release_claimed_at: null,
    stripe_payment_intent_id: 'pi_1',
    amount_cents: 10000,
    nessi_fee_cents: 600,
    delivered_at: null,
    seller_stripe_account_id: 'acct_seller',
    ...overrides,
  };
}

/** Behaves like the conditional UPDATEs in the database: one row, compare-and-set. */
function fakeStore(row: Row) {
  const store: EscrowReleaseStore = {
    claim: vi.fn(async (id, statuses, at) => {
      // Yield first, so two callers interleave the way two requests do.
      await Promise.resolve();
      if (
        row.id !== id ||
        row.escrow_status !== 'held' ||
        row.release_claimed_at !== null ||
        !statuses.includes(row.status)
      ) {
        return null;
      }
      row.release_claimed_at = at;
      return { ...row };
    }),
    reclaimStale: vi.fn(async (id, staleBefore, at) => {
      await Promise.resolve();
      if (
        row.id !== id ||
        row.escrow_status !== 'held' ||
        row.release_claimed_at === null ||
        row.release_claimed_at >= staleBefore
      ) {
        return null;
      }
      row.release_claimed_at = at;
      return { ...row };
    }),
    complete: vi.fn(async (id, claimedAt, update) => {
      if (row.id !== id || row.release_claimed_at !== claimedAt) return false;
      Object.assign(row, update, { release_claimed_at: null });
      return true;
    }),
    unclaim: vi.fn(async (id, claimedAt) => {
      if (row.id === id && row.release_claimed_at === claimedAt) row.release_claimed_at = null;
    }),
  };
  return store;
}

/** A Stripe stand-in that honors idempotency keys the way Stripe does. */
function fakeTransfers() {
  const byKey = new Map<string, { id: string; amount: number }>();
  const transfer: SellerTransfer & { calls: number; byKey: typeof byKey } = Object.assign(
    vi.fn(async (input: Parameters<SellerTransfer>[0]) => {
      transfer.calls++;
      await Promise.resolve();
      const existing = byKey.get(input.idempotencyKey);
      if (existing) return existing;
      const created = { id: `tr_${byKey.size + 1}`, amount: input.amountCents };
      byKey.set(input.idempotencyKey, created);
      return created;
    }),
    { calls: 0, byKey },
  );
  return transfer;
}

const accept = (row: Row, store: EscrowReleaseStore, transfer: SellerTransfer) =>
  releaseOrderEscrow({
    order: row,
    fromStatuses: ['shipped', 'delivered', 'verification'],
    update: { status: 'released', escrow_status: 'released' },
    store,
    transfer,
    now: () => NOW,
  });

describe('releaseOrderEscrow', () => {
  it('pays the seller once when two accepts race', async () => {
    const row = order();
    const store = fakeStore(row);
    const transfer = fakeTransfers();

    const results = await Promise.all([
      accept(row, store, transfer),
      accept({ ...row }, store, transfer),
    ]);

    expect(results.map((r) => r.outcome).sort()).toEqual(['not_claimable', 'released']);
    expect(transfer.calls).toBe(1);
    expect(row).toMatchObject({ status: 'released', escrow_status: 'released' });
  });

  it('pays the seller once when an accept races the auto-release cron', async () => {
    const row = order();
    const store = fakeStore(row);
    const transfer = fakeTransfers();

    await Promise.all([
      accept(row, store, transfer),
      releaseOrderEscrow({
        order: { ...row },
        fromStatuses: ['delivered', 'verification'],
        update: { status: 'released', escrow_status: 'released' },
        store,
        transfer,
        now: () => NOW,
      }),
    ]);

    expect(transfer.calls).toBe(1);
  });

  it('sends a Stripe idempotency key derived from the order, and the net amount', async () => {
    const row = order();
    const transfer = fakeTransfers();
    await accept(row, fakeStore(row), transfer);
    expect(transfer).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey: 'order-release:order-1',
        amountCents: 9400,
        destination: 'acct_seller',
        paymentIntentId: 'pi_1',
        orderId: 'order-1',
      }),
    );
  });

  it('puts a failed transfer back as held and unclaimed, so release can be retried', async () => {
    const row = order();
    const store = fakeStore(row);
    const failing: SellerTransfer = vi.fn(async () => {
      throw new Error('Stripe timeout');
    });

    const first = await accept(row, store, failing);

    expect(first.outcome).toBe('transfer_failed');
    expect(row).toMatchObject({
      escrow_status: 'held',
      release_claimed_at: null,
      status: 'delivered',
    });

    const second = await accept(row, store, fakeTransfers());
    expect(second.outcome).toBe('released');
  });

  it('refuses to claim an order that is not held or not in an allowed status', async () => {
    const transfer = fakeTransfers();
    for (const row of [
      order({ escrow_status: 'disputed', status: 'disputed' }),
      order({ escrow_status: 'released', status: 'released' }),
      order({ status: 'paid' }),
    ]) {
      expect((await accept(row, fakeStore(row), transfer)).outcome).toBe('not_claimable');
    }
    expect(transfer.calls).toBe(0);
  });

  it('waits, holding nothing, when the seller of record has no connected Stripe account', async () => {
    // The account is read from the claimed row (a shop's sale pays the shop), so the claim is
    // taken, found to have no destination and released again: the order is back to plain held.
    const row = order({ seller_stripe_account_id: null });
    const store = fakeStore(row);
    const transfer = fakeTransfers();
    const result = await accept(row, store, transfer);
    expect(result.outcome).toBe('no_seller_account');
    expect(transfer).not.toHaveBeenCalled();
    expect(store.unclaim).toHaveBeenCalled();
  });

  it('under test payments, a seller with no connected account does not block release', async () => {
    vi.stubEnv('NESSI_TEST_PAYMENTS', '1');
    vi.stubEnv('VERCEL_ENV', '');
    vi.stubEnv('STRIPE_SECRET_KEY', '');
    try {
      const row = order({ seller_stripe_account_id: null });
      const transfer = fakeTransfers();
      const result = await accept(row, fakeStore(row), transfer);
      expect(result.outcome).toBe('released');
      expect(transfer).toHaveBeenCalledWith(
        expect.objectContaining({ destination: TEST_UNCONNECTED_DESTINATION }),
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('retries a stale claim (a crash after the transfer) with the same key, paying once', async () => {
    const claimedLongAgo = new Date(NOW.getTime() - RELEASE_CLAIM_STALE_MS - 1).toISOString();
    const row = order({ release_claimed_at: claimedLongAgo });
    const transfer = fakeTransfers();
    // The crashed attempt's transfer did go through.
    transfer.byKey.set('order-release:order-1', { id: 'tr_crashed', amount: 9400 });

    const result = await releaseOrderEscrow({
      order: row,
      fromStatuses: ['delivered', 'verification'],
      update: { status: 'released', escrow_status: 'released' },
      store: fakeStore(row),
      transfer,
      now: () => NOW,
      retryStaleClaim: true,
    });

    expect(result).toMatchObject({ outcome: 'released', transferId: 'tr_crashed' });
    expect(transfer.byKey.size).toBe(1);
  });

  it('leaves a fresh claim alone even for the cron', async () => {
    const row = order({ release_claimed_at: NOW.toISOString() });
    const transfer = fakeTransfers();
    const result = await releaseOrderEscrow({
      order: row,
      fromStatuses: ['delivered'],
      update: { status: 'released', escrow_status: 'released' },
      store: fakeStore(row),
      transfer,
      now: () => NOW,
      retryStaleClaim: true,
    });
    expect(result.outcome).toBe('not_claimable');
    expect(transfer.calls).toBe(0);
  });
});
