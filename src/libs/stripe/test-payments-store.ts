import { createAdminClient } from '@/libs/supabase/admin';
import type { Json } from '@/types/database';
import type { TestPaymentLedger, TestPaymentRow } from '@/libs/stripe/test-payments';

/**
 * The test-payments ledger in Postgres: `public.test_payments` (migration
 * `20261203000000_storage_buckets_and_test_payments.sql`). Service role only — RLS is on with no
 * policies. Used only while `NESSI_TEST_PAYMENTS=1` is honored.
 */

type Row = {
  id: string;
  kind: string;
  status: string;
  amount_cents: number;
  idempotency_key: string;
  payment_intent_id: string | null;
  metadata: Json;
};

function fromRow(row: Row): TestPaymentRow {
  return {
    id: row.id,
    kind: row.kind as TestPaymentRow['kind'],
    status: row.status,
    amountCents: row.amount_cents,
    idempotencyKey: row.idempotency_key,
    paymentIntentId: row.payment_intent_id,
    metadata: (row.metadata ?? {}) as Record<string, string>,
  };
}

export function createTestPaymentLedger(
  admin: ReturnType<typeof createAdminClient> = createAdminClient(),
): TestPaymentLedger {
  async function byKey(key: string): Promise<TestPaymentRow | null> {
    const { data, error } = await admin
      .from('test_payments')
      .select('*')
      .eq('idempotency_key', key)
      .maybeSingle();
    if (error) throw new Error(`test_payments read failed: ${error.message}`);
    return data ? fromRow(data) : null;
  }

  return {
    async insert(row) {
      const existing = await byKey(row.idempotencyKey);
      if (existing) return existing;
      const { data, error } = await admin
        .from('test_payments')
        .insert({
          id: row.id,
          kind: row.kind,
          status: row.status,
          amount_cents: row.amountCents,
          idempotency_key: row.idempotencyKey,
          payment_intent_id: row.paymentIntentId,
          metadata: row.metadata as Json,
        })
        .select('*')
        .single();
      if (error) {
        // Lost a race on the same key: the winner's row is the answer.
        const winner = await byKey(row.idempotencyKey);
        if (winner) return winner;
        throw new Error(`test_payments insert failed: ${error.message}`);
      }
      return fromRow(data);
    },

    async get(id) {
      const { data, error } = await admin
        .from('test_payments')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw new Error(`test_payments read failed: ${error.message}`);
      return data ? fromRow(data) : null;
    },

    async setStatus(id, status) {
      const { error } = await admin
        .from('test_payments')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw new Error(`test_payments update failed: ${error.message}`);
    },
  };
}
