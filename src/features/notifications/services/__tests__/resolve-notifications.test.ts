import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));

import { createAdminClient } from '@/libs/supabase/admin';
import { resolveNotificationsServer } from '../resolve-notifications';

type Row = {
  id: string;
  user_id: string;
  type: string;
  title: string | null;
  body: string | null;
  link: string | null;
  data: Record<string, unknown> | null;
  is_read: boolean;
};

/** A tiny notifications table: select + eq/in/contains filters, update by id. */
function fakeAdmin(rows: Row[]) {
  return {
    from: () => {
      const filters: ((r: Row) => boolean)[] = [];
      let patch: Partial<Row> | null = null;
      const chain = {
        select: () => chain,
        update: (p: Partial<Row>) => {
          patch = p;
          return chain;
        },
        eq: (k: keyof Row, v: unknown) => {
          filters.push((r) => r[k] === v);
          return chain;
        },
        in: (k: keyof Row, vs: unknown[]) => {
          filters.push((r) => vs.includes(r[k]));
          return chain;
        },
        contains: (k: 'data', v: Record<string, unknown>) => {
          filters.push((r) => Object.entries(v).every(([kk, vv]) => r[k]?.[kk] === vv));
          return chain;
        },
        then: (resolve: (v: unknown) => void) => {
          const hit = rows.filter((r) => filters.every((f) => f(r)));
          if (patch) for (const r of hit) Object.assign(r, patch);
          resolve({ data: hit, error: null });
        },
      };
      return chain;
    },
  };
}

const row = (o: Partial<Row>): Row => ({
  id: 'n1',
  user_id: 'u1',
  type: 'shop_invite',
  title: 'Olive invited you to join Tackle Box',
  body: 'As Contributor.',
  link: '/invite/tok-1',
  data: null,
  is_read: false,
  ...o,
});

describe('resolveNotificationsServer', () => {
  let rows: Row[];
  beforeEach(() => {
    rows = [
      row({}),
      row({ id: 'n2', link: '/invite/tok-2' }),
      row({
        id: 'n3',
        type: 'offer_received',
        link: '/dashboard/messages/t1',
        data: { offer_id: 'o1' },
        body: 'Reel',
      }),
    ];
    vi.mocked(createAdminClient).mockReturnValue(fakeAdmin(rows) as never);
  });

  it('marks the notification about a resolved subject read, and says how it ended', async () => {
    await resolveNotificationsServer(
      { types: ['shop_invite'], link: '/invite/tok-1' },
      { body: 'Accepted. You are a member of Tackle Box.' },
    );
    expect(rows[0]).toMatchObject({
      is_read: true,
      body: 'Accepted. You are a member of Tackle Box.',
    });
    expect(rows[1].is_read).toBe(false);
  });

  it('finds an offer’s notifications by the offer id', async () => {
    await resolveNotificationsServer(
      { types: ['offer_received', 'offer_countered'], offerId: 'o1' },
      { body: 'Reel. You accepted it.' },
    );
    expect(rows[2]).toMatchObject({ is_read: true, body: 'Reel. You accepted it.' });
  });

  it('never throws', async () => {
    vi.mocked(createAdminClient).mockImplementation(() => {
      throw new Error('no db');
    });
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(
      resolveNotificationsServer({ types: ['shop_invite'], link: '/invite/x' }, {}),
    ).resolves.toBeUndefined();
    errors.mockRestore();
  });
});
