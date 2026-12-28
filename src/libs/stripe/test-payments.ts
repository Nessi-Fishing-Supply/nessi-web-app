import type { PaymentGateway, PaymentIntentSnapshot } from '@/libs/stripe/payments';

/**
 * The local test payment provider, used only while `isTestPaymentsEnabled()` (see `test-mode.ts`).
 *
 * It implements the same `PaymentGateway` seam as Stripe, so checkout and order fulfillment run
 * their real code against it. Nothing leaves the machine: PaymentIntents, refunds and transfers
 * are rows in a ledger (`public.test_payments` in the app, an array in tests), and every id they
 * hand out starts with `test_` so test money is recognizable anywhere it lands (orders, checkouts).
 */

export const TEST_ID_PREFIX = {
  paymentIntent: 'test_pi_',
  refund: 'test_re_',
  transfer: 'test_tr_',
} as const;

export type TestPaymentKind = 'payment_intent' | 'refund' | 'transfer';

export interface TestPaymentRow {
  id: string;
  kind: TestPaymentKind;
  status: string;
  amountCents: number;
  idempotencyKey: string;
  paymentIntentId: string | null;
  metadata: Record<string, string>;
}

/** Where test payments are kept. `insert` is idempotent on `idempotencyKey`: it returns the row
 * already stored under that key instead of a second one. */
export interface TestPaymentLedger {
  insert(row: TestPaymentRow): Promise<TestPaymentRow>;
  get(id: string): Promise<TestPaymentRow | null>;
  setStatus(id: string, status: string): Promise<void>;
}

/** The outcomes the checkout page offers. `authenticate` stops at `requires_action`, the way a
 * 3D Secure challenge does; `complete_authentication` then finishes it. */
export type TestPaymentOutcome = 'succeed' | 'decline' | 'authenticate' | 'complete_authentication';

export const TEST_PAYMENT_OUTCOMES: readonly TestPaymentOutcome[] = [
  'succeed',
  'decline',
  'authenticate',
  'complete_authentication',
];

export interface TestConfirmResult extends PaymentIntentSnapshot {
  declineMessage?: string;
}

export interface TestPaymentGateway extends PaymentGateway {
  readonly kind: 'test';
  confirm(id: string, outcome: TestPaymentOutcome): Promise<TestConfirmResult>;
}

export function isTestPaymentGateway(
  gateway: PaymentGateway | null | undefined,
): gateway is TestPaymentGateway {
  return (gateway as TestPaymentGateway | null)?.kind === 'test';
}

const CANCELABLE = new Set(['requires_payment_method', 'requires_confirmation', 'requires_action']);
const PAYABLE = new Set(['requires_payment_method', 'requires_action']);

const newId = (prefix: string) => `${prefix}${crypto.randomUUID().replace(/-/g, '')}`;

function snapshot(row: TestPaymentRow): PaymentIntentSnapshot {
  return {
    id: row.id,
    clientSecret: `${row.id}_secret_test`,
    status: row.status,
    amountCents: row.amountCents,
  };
}

export function createTestPaymentGateway(ledger: TestPaymentLedger): TestPaymentGateway {
  async function requireIntent(id: string): Promise<TestPaymentRow> {
    const row = await ledger.get(id);
    if (!row || row.kind !== 'payment_intent') {
      throw new Error(`Test PaymentIntent ${id} not found`);
    }
    return row;
  }

  return {
    kind: 'test',

    async createPaymentIntent(input) {
      const row = await ledger.insert({
        id: newId(TEST_ID_PREFIX.paymentIntent),
        kind: 'payment_intent',
        status: 'requires_payment_method',
        amountCents: input.amountCents,
        idempotencyKey: input.idempotencyKey,
        paymentIntentId: null,
        metadata: {
          ...input.metadata,
          ...(input.transferGroup ? { transfer_group: input.transferGroup } : {}),
        },
      });
      return snapshot(row);
    },

    async retrievePaymentIntent(id) {
      return snapshot(await requireIntent(id));
    },

    async cancelPaymentIntent(id) {
      const row = await requireIntent(id);
      if (CANCELABLE.has(row.status)) await ledger.setStatus(id, 'canceled');
    },

    async refund(input) {
      const row = await ledger.insert({
        id: newId(TEST_ID_PREFIX.refund),
        kind: 'refund',
        status: 'succeeded',
        amountCents: input.amountCents,
        idempotencyKey: input.idempotencyKey,
        paymentIntentId: input.paymentIntentId,
        metadata: input.metadata ?? {},
      });
      return { id: row.id };
    },

    async confirm(id, outcome) {
      const row = await requireIntent(id);
      if (row.status === 'succeeded' && outcome !== 'decline') return snapshot(row);

      if (outcome === 'complete_authentication') {
        if (row.status !== 'requires_action') {
          throw new Error(`Test PaymentIntent ${id} is not waiting for authentication`);
        }
      } else if (!PAYABLE.has(row.status)) {
        throw new Error(`Test PaymentIntent ${id} cannot be paid from ${row.status}`);
      }

      if (outcome === 'decline') {
        await ledger.setStatus(id, 'requires_payment_method');
        return {
          ...snapshot({ ...row, status: 'requires_payment_method' }),
          declineMessage: 'Your card was declined. (Test payment: nothing was charged.)',
        };
      }

      const status = outcome === 'authenticate' ? 'requires_action' : 'succeeded';
      await ledger.setStatus(id, status);
      return snapshot({ ...row, status });
    },
  };
}

export interface TestTransferInput {
  orderId: string;
  paymentIntentId: string;
  amountCents: number;
  destination: string;
  idempotencyKey: string;
}

/** A seller payout under test payments: recorded, never sent. Same key, same transfer. */
export async function recordTestTransfer(
  ledger: TestPaymentLedger,
  input: TestTransferInput,
): Promise<{ id: string }> {
  const row = await ledger.insert({
    id: newId(TEST_ID_PREFIX.transfer),
    kind: 'transfer',
    status: 'paid',
    amountCents: input.amountCents,
    idempotencyKey: input.idempotencyKey,
    paymentIntentId: input.paymentIntentId,
    metadata: { order_id: input.orderId, destination: input.destination },
  });
  return { id: row.id };
}

/** For tests and scripts: a ledger that lives in memory. */
export function createInMemoryTestLedger(): TestPaymentLedger & { rows(): TestPaymentRow[] } {
  const rows: TestPaymentRow[] = [];
  return {
    rows: () => rows.map((r) => ({ ...r })),
    async insert(row) {
      const existing = rows.find((r) => r.idempotencyKey === row.idempotencyKey);
      if (existing) return { ...existing };
      rows.push({ ...row });
      return { ...row };
    },
    async get(id) {
      const row = rows.find((r) => r.id === id);
      return row ? { ...row } : null;
    },
    async setStatus(id, status) {
      const row = rows.find((r) => r.id === id);
      if (row) row.status = status;
    },
  };
}
