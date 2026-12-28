import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));

import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { createReviewServer, ReviewAlreadyExistsError } from '../review-server';

/**
 * Members cannot INSERT into `reviews` through the Supabase API any more (migration
 * 20261201000600): that path skipped the route's moderation. `POST /api/reviews` checks
 * eligibility and moderation, then this writes with the service role.
 */
describe('createReviewServer', () => {
  const insert = vi.fn();
  const single = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    insert.mockReturnValue({ select: () => ({ single }) });
    vi.mocked(createAdminClient).mockReturnValue({ from: () => ({ insert }) } as never);
    vi.mocked(createClient).mockRejectedValue(new Error('the session client cannot insert'));
  });

  it('writes with the service role, as the reviewer the route authenticated', async () => {
    single.mockResolvedValue({ data: { id: 'r1', rating: 5 }, error: null });

    const review = await createReviewServer('buyer-1', {
      order_id: 'order-1',
      rating: 5,
      body: 'Great rod',
    });

    expect(review).toMatchObject({ id: 'r1' });
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ order_id: 'order-1', reviewer_id: 'buyer-1', rating: 5 }),
    );
    // Never a client-chosen subject or timestamp; the trigger fills those from the order.
    expect(insert.mock.calls[0][0]).not.toHaveProperty('created_at');
    expect(insert.mock.calls[0][0]).not.toHaveProperty('is_hidden');
  });

  it('still maps the one-per-order constraint to ReviewAlreadyExistsError', async () => {
    single.mockResolvedValue({ data: null, error: { code: '23505', message: 'dup' } });
    await expect(
      createReviewServer('buyer-1', { order_id: 'order-1', rating: 4, body: null }),
    ).rejects.toBeInstanceOf(ReviewAlreadyExistsError);
  });
});
