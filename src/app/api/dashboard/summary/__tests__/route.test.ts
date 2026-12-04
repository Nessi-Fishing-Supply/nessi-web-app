// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/libs/shop-permissions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/libs/shop-permissions')>();
  return { ...actual, getShopMemberWithRole: vi.fn() };
});

import { GET } from '../route';
import { createClient } from '@/libs/supabase/server';
import { getShopMemberWithRole } from '@/libs/shop-permissions';

const SHOP = '66660001-0000-4000-8000-000000000001';
const rpc = vi.fn();

function signIn(userId: string | null) {
  vi.mocked(createClient).mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: userId ? { id: userId } : null } }),
    },
    rpc,
  } as any);
}

function get(context?: string) {
  return new Request('http://localhost/api/dashboard/summary', {
    headers: context ? { 'X-Nessi-Context': context } : {},
  });
}

const memberRows = {
  context: 'member',
  is_seller: false,
  payouts_ready: false,
  listings: { active: 0, draft: 0, views: 0, watchers: 0 },
  seller_orders: [],
  buyer_orders: [],
  offers: [],
  saved: 4,
  following: 1,
  unread_messages: 2,
  unread_notifications: 0,
  pending_invites: null,
  activity: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ data: memberRows, error: null });
});

describe('GET /api/dashboard/summary', () => {
  it('401s a guest without touching the database', async () => {
    signIn(null);
    const res = await GET(get());
    expect(res.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('reads the caller’s own member summary: no member id is ever taken from the request', async () => {
    signIn('member-1');
    const res = await GET(get('member'));
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('get_dashboard_summary', { p_shop_id: null });
    const body = await res.json();
    expect(body.counts.saved).toBe(4);
    expect(body.counts.unreadMessages).toBe(2);
  });

  it('refuses a shop the caller does not staff, before reading anything', async () => {
    signIn('member-1');
    vi.mocked(getShopMemberWithRole).mockResolvedValue(null);
    const res = await GET(get(`shop:${SHOP}`));
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe('SHOP_ACCESS_REVOKED');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('reads a shop’s summary for its staff', async () => {
    signIn('member-1');
    vi.mocked(getShopMemberWithRole).mockResolvedValue({ id: 'm' } as any);
    rpc.mockResolvedValue({
      data: { ...memberRows, context: 'shop', saved: null, following: null },
      error: null,
    });
    const res = await GET(get(`shop:${SHOP}`));
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('get_dashboard_summary', { p_shop_id: SHOP });
    expect((await res.json()).context).toBe('shop');
  });

  it('turns the database’s own refusal into a 403', async () => {
    signIn('member-1');
    vi.mocked(getShopMemberWithRole).mockResolvedValue({ id: 'm' } as any);
    rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'no access' } });
    const res = await GET(get(`shop:${SHOP}`));
    expect(res.status).toBe(403);
  });

  it('rejects a malformed shop id', async () => {
    signIn('member-1');
    const res = await GET(get('shop:not-a-uuid'));
    expect(res.status).toBe(403);
    expect(getShopMemberWithRole).not.toHaveBeenCalled();
  });
});
