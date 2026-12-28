import { describe, it, expect, vi, beforeEach } from 'vitest';
import { dehydrate } from '@tanstack/react-query';

vi.mock('server-only', () => ({}));

/**
 * A stand-in for the user-scoped Supabase client: each `from(table)` resolves to the rows the
 * test gave that table, and records the filters applied, so a test can see what was asked for.
 */
const db = vi.hoisted(() => ({
  rows: {} as Record<string, unknown>,
  errors: {} as Record<string, { code?: string; message: string } | undefined>,
  calls: [] as { table: string; op: string; args: unknown[] }[],
}));
function query(table: string) {
  const result = () => ({ data: db.rows[table] ?? null, error: db.errors[table] ?? null });
  const chain: Record<string, unknown> = {};
  for (const op of ['select', 'eq', 'in', 'is']) {
    chain[op] = (...args: unknown[]) => {
      db.calls.push({ table, op, args });
      return chain;
    };
  }
  chain.single = async () => result();
  chain.then = (resolve: (value: unknown) => unknown) => resolve(result());
  return chain;
}
const createClient = vi.hoisted(() => vi.fn());
vi.mock('@/libs/supabase/server', () => ({ createClient }));

const orders = vi.hoisted(() => ({
  getBuyerOrdersForClient: vi.fn(async () => [{ id: 'o1' }]),
  getSellerOrdersForClient: vi.fn(async () => [{ id: 's1' }]),
}));
vi.mock('@/features/orders/services/order-server', () => orders);

const summaryServer = vi.hoisted(() => ({
  getDashboardSummaryServer: vi.fn(async () => ({ context: 'member' })),
}));
vi.mock('@/features/dashboard/services/dashboard-summary-server', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...summaryServer,
}));

import {
  prefetchDashboardSummary,
  prefetchBuyerOrders,
  prefetchIdentity,
  prefetchMemberSales,
  readMemberRow,
  readShopsByMember,
} from '../dashboard-prefetch';
import { makeServerQueryClient } from '@/libs/query-client-server';

function keys(client: ReturnType<typeof makeServerQueryClient>) {
  return dehydrate(client).queries.map((q) => q.queryKey);
}

beforeEach(() => {
  vi.clearAllMocks();
  db.rows = {};
  db.errors = {};
  db.calls = [];
  createClient.mockImplementation(async () => ({ from: query }));
});

describe('readMemberRow', () => {
  it('reads the member’s own row through the user-scoped client', async () => {
    db.rows.members = { id: 'u1', is_seller: true };
    await expect(readMemberRow('u1')).resolves.toEqual({ id: 'u1', is_seller: true });
    expect(createClient).toHaveBeenCalled();
    expect(db.calls).toContainEqual({ table: 'members', op: 'eq', args: ['id', 'u1'] });
  });

  it('answers null for a member with no row, like the browser read', async () => {
    db.errors.members = { code: 'PGRST116', message: 'no rows' };
    await expect(readMemberRow('u1')).resolves.toBeNull();
  });

  it('throws on any other failure, so the prefetch is dropped rather than cached as null', async () => {
    db.errors.members = { code: '500', message: 'down' };
    await expect(readMemberRow('u1')).rejects.toThrow('down');
  });
});

describe('readShopsByMember', () => {
  it('returns no shops without asking for shops when the member belongs to none', async () => {
    db.rows.shop_members = [];
    await expect(readShopsByMember('u1')).resolves.toEqual([]);
    expect(db.calls.some((c) => c.table === 'shops')).toBe(false);
  });

  it('reads the live shops of every membership', async () => {
    db.rows.shop_members = [{ shop_id: 's1' }, { shop_id: 's2' }];
    db.rows.shops = [{ id: 's1' }];
    await expect(readShopsByMember('u1')).resolves.toEqual([{ id: 's1' }]);
    expect(db.calls).toContainEqual({ table: 'shops', op: 'in', args: ['id', ['s1', 's2']] });
    expect(db.calls).toContainEqual({ table: 'shops', op: 'is', args: ['deleted_at', null] });
  });
});

describe('prefetches', () => {
  it('put identity under the keys useMember and useShopsByMember read, and return the member', async () => {
    db.rows.members = { id: 'u1', is_seller: false };
    db.rows.shop_members = [];
    const client = makeServerQueryClient();
    await expect(prefetchIdentity(client, 'u1')).resolves.toEqual({ id: 'u1', is_seller: false });
    expect(keys(client)).toEqual(
      expect.arrayContaining([
        ['members', 'u1'],
        ['shops', 'member', 'u1'],
      ]),
    );
  });

  it('leave a failed read out of what the browser receives', async () => {
    db.errors.members = { message: 'down' };
    db.rows.shop_members = [];
    const client = makeServerQueryClient();
    await prefetchIdentity(client, 'u1');
    expect(keys(client)).toEqual([['shops', 'member', 'u1']]);
  });

  it('put orders and member-context sales under useOrders’ and useSellerOrders’ keys', async () => {
    const client = makeServerQueryClient();
    await Promise.all([prefetchBuyerOrders(client), prefetchMemberSales(client)]);
    expect(keys(client)).toEqual(
      expect.arrayContaining([['orders'], ['orders', 'seller', 'member', undefined]]),
    );
    expect(orders.getSellerOrdersForClient).toHaveBeenCalledWith(undefined, { type: 'member' });
  });

  it('puts the member’s summary under the key useDashboardSummary reads in member context', async () => {
    const client = makeServerQueryClient();
    await prefetchDashboardSummary(client, 'u1');
    expect(keys(client)).toEqual([['dashboard', 'summary', 'member']]);
    expect(summaryServer.getDashboardSummaryServer).toHaveBeenCalledWith('u1', { type: 'member' });
  });
});
