import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { wireDashboardSummaryInvalidation } from '@/features/dashboard/utils/summary-invalidation';

const SUMMARY = ['dashboard', 'summary', 'member'];
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let client: QueryClient;
let unwire: () => void;

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  unwire = wireDashboardSummaryInvalidation(client);
  client.setQueryData(SUMMARY, { stats: {} });
  client.setQueryData(['orders'], []);
  client.setQueryData(['cart', 'u1'], []);
});

afterEach(() => {
  unwire();
  client.clear();
});

const summaryStale = () => client.getQueryState(SUMMARY)?.isInvalidated === true;

describe('wireDashboardSummaryInvalidation', () => {
  it('invalidates the summary when a family it is computed from is invalidated', async () => {
    await client.invalidateQueries({ queryKey: ['orders'] });
    await flush();
    expect(summaryStale()).toBe(true);
  });

  it('leaves the summary alone when an unrelated family is invalidated', async () => {
    await client.invalidateQueries({ queryKey: ['cart', 'u1'] });
    await flush();
    expect(summaryStale()).toBe(false);
  });

  it('invalidates the summary after any successful mutation (optimistic ones included)', async () => {
    await client
      .getMutationCache()
      .build(client, { mutationFn: async () => 'ok' })
      .execute(undefined);
    await flush();
    expect(summaryStale()).toBe(true);
  });

  it('does not invalidate on a failed mutation', async () => {
    await client
      .getMutationCache()
      .build(client, {
        mutationFn: async () => {
          throw new Error('nope');
        },
      })
      .execute(undefined)
      .catch(() => {});
    await flush();
    expect(summaryStale()).toBe(false);
  });

  it('stops after unwiring', async () => {
    unwire();
    await client.invalidateQueries({ queryKey: ['orders'] });
    await flush();
    expect(summaryStale()).toBe(false);
  });
});
