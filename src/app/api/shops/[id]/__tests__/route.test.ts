// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const permission = vi.hoisted(() => ({ result: null as unknown }));
vi.mock('@/libs/shop-permissions', () => ({
  requireShopPermission: vi.fn(async () => permission.result),
}));
const adminFrom = vi.hoisted(() => vi.fn());
vi.mock('@/libs/supabase/admin', () => ({
  createAdminClient: () => ({ from: adminFrom, storage: { from: vi.fn() } }),
}));

import { DELETE } from '../route';
import { POST as addMember } from '../members/route';

const role = (slug: string, is_system: boolean) => ({
  user: { id: 'u1' },
  shopId: 'shop-1',
  member: { shop_roles: { slug, is_system, permissions: { shop_settings: 'full' } } },
});

const call = () =>
  DELETE(new Request('http://localhost/api/shops/shop-1', { method: 'DELETE' }), {
    params: Promise.resolve({ id: 'shop-1' }),
  });

describe('DELETE /api/shops/[id]', () => {
  beforeEach(() => vi.clearAllMocks());

  it('refuses anyone but the Owner, even a role with full Shop settings', async () => {
    permission.result = role('custom-settings', false);
    const res = await call();
    expect(res.status).toBe(403);
    expect(adminFrom).not.toHaveBeenCalled();
  });

  it('refuses a Manager', async () => {
    permission.result = role('manager', true);
    expect((await call()).status).toBe(403);
    expect(adminFrom).not.toHaveBeenCalled();
  });
});

describe('POST /api/shops/[id]/members', () => {
  it('never adds a member without an invite', async () => {
    permission.result = role('owner', true);
    const res = await addMember(
      new Request('http://localhost/api/shops/shop-1/members', {
        method: 'POST',
        body: JSON.stringify({ memberId: 'victim', roleId: 'owner-role' }),
      }),
      { params: Promise.resolve({ id: 'shop-1' }) },
    );
    expect(res.status).toBe(410);
    expect(adminFrom).not.toHaveBeenCalled();
  });
});

describe('POST /api/shops/[id]/ownership', () => {
  it('lets only the Owner start a transfer, not a role with full Members', async () => {
    const { POST } = await import('../ownership/route');
    permission.result = role('custom-members', false);
    const res = await POST(
      new Request('http://localhost/api/shops/shop-1/ownership', {
        method: 'POST',
        body: JSON.stringify({ newOwnerId: 'accomplice' }),
      }),
      { params: Promise.resolve({ id: 'shop-1' }) },
    );
    expect(res.status).toBe(403);
    expect(adminFrom).not.toHaveBeenCalled();
  });
});
