import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/libs/shop-permissions', () => ({ requireShopPermission: vi.fn() }));
vi.mock('@/features/email/services/send-email', () => ({ sendEmail: vi.fn() }));
vi.mock('@/features/notifications/services/notifications-server', () => ({
  createNotificationServer: vi.fn(async () => undefined),
}));

import { createAdminClient } from '@/libs/supabase/admin';
import { requireShopPermission } from '@/libs/shop-permissions';
import { sendEmail } from '@/features/email/services/send-email';
import { createNotificationServer } from '@/features/notifications/services/notifications-server';
import { POST } from '../route';

const OWNER = 'owner-1';
const MATE = 'mate-1';

/** A chainable stand-in for the admin client: every query resolves to the row its table answers. */
function fakeAdmin() {
  const answers: Record<string, unknown> = {
    shop_members: { member_id: MATE },
    shop_ownership_transfers: null,
    members: { first_name: 'Olive', last_name: 'Owner' },
    shops: { shop_name: 'Tackle Box' },
  };
  const inserted: Record<string, unknown>[] = [];
  const from = (table: string) => {
    let insertMode = false;
    const chain: Record<string, unknown> = {};
    const self = () => chain;
    for (const m of ['select', 'eq', 'gt', 'lte', 'update']) chain[m] = vi.fn(self);
    chain.insert = vi.fn((row: Record<string, unknown>) => {
      inserted.push(row);
      insertMode = true;
      return chain;
    });
    const result = () =>
      insertMode
        ? { data: { id: 'transfer-1' }, error: null }
        : { data: answers[table] ?? null, error: null };
    chain.single = vi.fn(async () => result());
    chain.maybeSingle = vi.fn(async () => result());
    chain.then = (resolve: (v: unknown) => void) => resolve({ data: null, error: null });
    return chain;
  };
  return {
    inserted,
    client: {
      from,
      auth: {
        admin: {
          getUserById: vi.fn(async () => ({ data: { user: { email: 'mate@nessi.test' } } })),
        },
      },
    },
  };
}

const transfer = () =>
  POST(
    new Request('http://localhost/api/shops/shop-1/ownership', {
      method: 'POST',
      body: JSON.stringify({ newOwnerId: MATE }),
    }),
    { params: Promise.resolve({ id: 'shop-1' }) },
  );

describe('POST /api/shops/[id]/ownership', () => {
  let admin: ReturnType<typeof fakeAdmin>;

  beforeEach(() => {
    vi.clearAllMocks();
    admin = fakeAdmin();
    vi.mocked(createAdminClient).mockReturnValue(admin.client as never);
    vi.mocked(requireShopPermission).mockResolvedValue({
      user: { id: OWNER },
      member: { shop_roles: { is_system: true, slug: 'owner' } },
    } as never);
  });

  it('tells the new owner in the app even when the email cannot be sent', async () => {
    vi.mocked(sendEmail).mockRejectedValue(new Error('RESEND_API_KEY is not set'));

    const res = await transfer();

    expect(res.status).toBe(200);
    expect(createNotificationServer).toHaveBeenCalledWith(
      MATE,
      'shop_ownership_transfer',
      expect.objectContaining({ link: expect.stringMatching(/^\/shop\/transfer\//) }),
    );
    const body = await res.json();
    expect(body.emailSent).toBe(false);
    expect(body.notified).toBe(true);
    // The owner gets the accept link to pass on, on the same token the request was stored with.
    const token = admin.inserted[0].token as string;
    expect(body.transferUrl).toMatch(new RegExp(`/shop/transfer/${token}$`));
  });

  it('reports the email as sent when it went', async () => {
    vi.mocked(sendEmail).mockResolvedValue({ data: { id: 'e1' }, error: null } as never);

    const body = await (await transfer()).json();

    expect(body.emailSent).toBe(true);
    expect(createNotificationServer).toHaveBeenCalledTimes(1);
  });

  it('still answers success when the notification itself fails', async () => {
    vi.mocked(sendEmail).mockRejectedValue(new Error('no key'));
    vi.mocked(createNotificationServer).mockRejectedValue(new Error('db down'));

    const res = await transfer();

    expect(res.status).toBe(200);
    expect((await res.json()).notified).toBe(false);
  });
});
