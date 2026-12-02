import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));

import { createAdminClient } from '@/libs/supabase/admin';
import { GET } from '../route';

describe('GET /api/cron/reservations-release', () => {
  const rpc = vi.fn();
  beforeEach(() => {
    process.env.CRON_SECRET = 'cron-secret';
    rpc.mockReset().mockResolvedValue({ data: null, error: null });
    vi.mocked(createAdminClient).mockReturnValue({ rpc } as never);
  });

  it('refuses a caller without the cron secret', async () => {
    const res = await GET(new Request('http://localhost/api/cron/reservations-release'));
    expect(res.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('sweeps every lapsed hold back on sale', async () => {
    const res = await GET(
      new Request('http://localhost/api/cron/reservations-release', {
        headers: { Authorization: 'Bearer cron-secret' },
      }),
    );
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('release_expired_reservations');
  });

  it('answers 500 when the sweep fails, so the failure is visible in the cron log', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'down' } });
    const res = await GET(
      new Request('http://localhost/api/cron/reservations-release', {
        headers: { Authorization: 'Bearer cron-secret' },
      }),
    );
    expect(res.status).toBe(500);
  });
});
