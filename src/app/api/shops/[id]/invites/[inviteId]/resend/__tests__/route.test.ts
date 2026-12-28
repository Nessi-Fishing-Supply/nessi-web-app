// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

const repoint = vi.hoisted(() => vi.fn(async () => 1));
vi.mock('@/features/notifications/services/resolve-notifications', () => ({
  repointNotificationsServer: repoint,
}));
vi.mock('@/libs/shop-permissions', () => ({
  requireShopPermission: vi.fn(async () => ({ user: { id: 'owner-1' } })),
}));
vi.mock('@/features/email/services/send-email', () => ({ sendEmail: vi.fn() }));
vi.mock('@/features/shops/utils/deliver-email', () => ({ deliverEmail: vi.fn(async () => true) }));

const invite = {
  id: 'inv-1',
  shop_id: 'shop-1',
  status: 'pending',
  token: 'old-tok',
  role_id: 'r1',
  email: 'a@b.c',
};
vi.mock('@/libs/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let patch: Record<string, unknown> | null = null;
      const row =
        table === 'shop_invites'
          ? invite
          : table === 'shops'
            ? { shop_name: 'Tackle Box' }
            : table === 'members'
              ? { first_name: 'Olive', last_name: 'Ng' }
              : { name: 'Contributor' };
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        update: (p: Record<string, unknown>) => ((patch = p), chain),
        maybeSingle: async () => ({ data: row, error: null }),
        single: async () => ({ data: { ...row, ...(patch ?? {}) }, error: null }),
      };
      return chain;
    },
  }),
}));

import { POST } from '../route';

describe('POST /api/shops/[id]/invites/[inviteId]/resend', () => {
  it('moves the invitee’s notification from the old token to the new one', async () => {
    const res = await POST(new Request('http://localhost/api/shops/shop-1/invites/inv-1/resend'), {
      params: Promise.resolve({ id: 'shop-1', inviteId: 'inv-1' }),
    });
    expect(res.status).toBe(200);
    const { token } = (await res.json()) as { token: string };
    expect(token).not.toBe('old-tok');
    expect(repoint).toHaveBeenCalledWith(
      { types: ['shop_invite'], link: '/invite/old-tok' },
      `/invite/${token}`,
    );
  });
});
