import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('server-only', () => ({}));
// React's request cache is a no-op outside a server render; call straight through in tests.
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  cache: <T>(fn: T) => fn,
}));

const getUser = vi.hoisted(() => vi.fn());
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => ({ auth: { getUser } }) }));

import { getServerUser } from '../server-user';

beforeEach(() => vi.clearAllMocks());

describe('getServerUser', () => {
  it('returns the verified member', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    await expect(getServerUser()).resolves.toEqual({ id: 'u1' });
  });

  it('returns null for a guest (no session)', async () => {
    getUser.mockResolvedValue({
      data: { user: null },
      error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' },
    });
    await expect(getServerUser()).resolves.toBeNull();
  });

  it('returns undefined, not "guest", when Supabase Auth could not be asked', async () => {
    getUser.mockResolvedValue({
      data: { user: null },
      error: { name: 'AuthRetryableFetchError', message: 'fetch failed' },
    });
    await expect(getServerUser()).resolves.toBeUndefined();
    getUser.mockRejectedValue(new Error('network'));
    await expect(getServerUser()).resolves.toBeUndefined();
  });
});
