// @vitest-environment node
/**
 * The dashboard and the Active tab must give a seller one number. Compares `get_dashboard_summary`
 * with the listings table for seeded sellers, holds included. Read-only.
 *
 *   pnpm vitest run src/features/dashboard/services/__tests__/active-count.db.test.ts
 */
import { describe, expect, it } from 'vitest';
import { SEED, localDbReachable, signInAs } from '@/test-utils/local-db';

const reachable = await localDbReachable();

describe.skipIf(!reachable)('the dashboard’s active listing count', () => {
  it.each([SEED.tom, SEED.hank])('counts active and on-hold listings for $email', async (who) => {
    const { client } = await signInAs(who.email);
    const { count } = await client
      .from('listings')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', who.id)
      .is('shop_id', null)
      .is('deleted_at', null)
      .in('status', ['active', 'reserved']);

    const { data, error } = await client.rpc('get_dashboard_summary');

    expect(error).toBeNull();
    expect((data as { listings: { active: number } }).listings.active).toBe(count);
  });
});
