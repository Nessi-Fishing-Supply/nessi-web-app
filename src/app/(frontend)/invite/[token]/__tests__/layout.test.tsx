import { describe, expect, it, vi, beforeEach } from 'vitest';

const single = vi.fn();

vi.mock('@/libs/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ single }) }) }),
  }),
}));

import InviteLayout from '../layout';

const params = (token: string) => Promise.resolve({ token });

describe('invite layout', () => {
  beforeEach(() => {
    single.mockReset();
  });

  // The layout runs before `loading.tsx` streams, so this is what lets a dead invite link answer
  // with a 404 status instead of a 200 page that swaps to the not-found screen.
  it('answers 404 for a token that matches no invite', async () => {
    single.mockResolvedValue({ data: null, error: { code: 'PGRST116' } });

    await expect(
      InviteLayout({ children: <p>invite</p>, params: params('not-a-real-token') }),
    ).rejects.toMatchObject({ digest: expect.stringContaining('404') });
  });

  it('renders the page for a token that matches an invite', async () => {
    single.mockResolvedValue({
      data: { token: 'tok-1', status: 'pending', expires_at: '2099-01-01T00:00:00Z' },
      error: null,
    });

    const children = <p>invite</p>;
    await expect(InviteLayout({ children, params: params('tok-1') })).resolves.toBe(children);
  });
});
