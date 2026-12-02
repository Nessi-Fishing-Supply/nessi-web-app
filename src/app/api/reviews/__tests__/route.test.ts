// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/libs/moderation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/libs/moderation')>();
  return { ...actual, logModerationFlag: vi.fn() };
});
vi.mock('@/features/reviews/services/review-server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/reviews/services/review-server')>();
  return {
    ...actual,
    getReviewsForSubjectServer: vi.fn(),
    getOrderForReviewServer: vi.fn(),
    getReviewByOrderServer: vi.fn(),
    createReviewServer: vi.fn(),
  };
});

import { GET, POST } from '../route';
import { createClient } from '@/libs/supabase/server';
import { logModerationFlag, EXPLICIT_BLOCKLIST } from '@/libs/moderation';
import {
  createReviewServer,
  getOrderForReviewServer,
  getReviewByOrderServer,
  getReviewsForSubjectServer,
  ReviewAlreadyExistsError,
} from '@/features/reviews/services/review-server';

const ORDER_ID = '0b5a3c1e-2f4d-4a6b-8c9d-0e1f2a3b4c5d';
const BUYER = 'buyer-1';

function signIn(userId: string | null) {
  vi.mocked(createClient).mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: userId ? { id: userId } : null } }),
    },
  } as any);
}

function post(body: unknown) {
  return new Request('http://localhost/api/reviews', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

const created = {
  id: 'review-1',
  rating: 5,
  body: 'Reel was spotless.',
  listing_id: 'listing-1',
  listing_title: 'Shimano Stradic',
  created_at: '2026-12-01T00:00:00Z',
  reviewer: { first_name: 'Dana', avatar_url: null },
};

describe('POST /api/reviews', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    signIn(BUYER);
    vi.mocked(getOrderForReviewServer).mockResolvedValue({ buyer_id: BUYER, status: 'released' });
    vi.mocked(getReviewByOrderServer).mockResolvedValue(null);
    vi.mocked(createReviewServer).mockResolvedValue(created);
  });

  it('requires a signed-in user', async () => {
    signIn(null);
    const res = await POST(post({ order_id: ORDER_ID, rating: 5 }));
    expect(res.status).toBe(401);
    expect(createReviewServer).not.toHaveBeenCalled();
  });

  it('rejects a body that is not JSON', async () => {
    const res = await POST(post('{not json'));
    expect(res.status).toBe(400);
  });

  it('rejects an invalid rating before touching the order', async () => {
    const res = await POST(post({ order_id: ORDER_ID, rating: 7 }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/one to five/);
    expect(getOrderForReviewServer).not.toHaveBeenCalled();
  });

  it('answers 404 when the caller cannot see the order', async () => {
    vi.mocked(getOrderForReviewServer).mockResolvedValue(null);
    const res = await POST(post({ order_id: ORDER_ID, rating: 5 }));
    expect(res.status).toBe(404);
  });

  it('refuses the seller', async () => {
    signIn('seller-1');
    const res = await POST(post({ order_id: ORDER_ID, rating: 5 }));
    expect(res.status).toBe(403);
    expect(createReviewServer).not.toHaveBeenCalled();
  });

  it('refuses an order that is not released yet', async () => {
    vi.mocked(getOrderForReviewServer).mockResolvedValue({ buyer_id: BUYER, status: 'delivered' });
    const res = await POST(post({ order_id: ORDER_ID, rating: 5 }));
    expect(res.status).toBe(409);
    expect(createReviewServer).not.toHaveBeenCalled();
  });

  it('refuses a second review', async () => {
    vi.mocked(getReviewByOrderServer).mockResolvedValue(created);
    const res = await POST(post({ order_id: ORDER_ID, rating: 5 }));
    expect(res.status).toBe(409);
    expect(createReviewServer).not.toHaveBeenCalled();
  });

  it('maps a lost race on the unique constraint to 409', async () => {
    vi.mocked(createReviewServer).mockRejectedValue(new ReviewAlreadyExistsError());
    const res = await POST(post({ order_id: ORDER_ID, rating: 5 }));
    expect(res.status).toBe(409);
  });

  it('blocks text that fails moderation and logs the flag', async () => {
    const res = await POST(
      post({ order_id: ORDER_ID, rating: 1, body: `you are a ${EXPLICIT_BLOCKLIST[0]}` }),
    );
    expect(res.status).toBe(422);
    expect(createReviewServer).not.toHaveBeenCalled();
    expect(logModerationFlag).toHaveBeenCalledWith(
      expect.objectContaining({ context: 'review', action: 'block', memberId: BUYER }),
    );
  });

  it('redacts contact details before saving', async () => {
    const res = await POST(
      post({ order_id: ORDER_ID, rating: 5, body: 'Great seller, call me at 615-555-0134' }),
    );
    expect(res.status).toBe(201);
    const saved = vi.mocked(createReviewServer).mock.calls[0][1];
    expect(saved.body).not.toContain('615-555-0134');
    expect(logModerationFlag).toHaveBeenCalledWith(
      expect.objectContaining({ context: 'review', action: 'redact' }),
    );
  });

  it('creates the review for an eligible buyer', async () => {
    const res = await POST(post({ order_id: ORDER_ID, rating: 5, body: ' Reel was spotless. ' }));
    expect(res.status).toBe(201);
    expect(createReviewServer).toHaveBeenCalledWith(BUYER, {
      order_id: ORDER_ID,
      rating: 5,
      body: 'Reel was spotless.',
    });
    expect((await res.json()).id).toBe('review-1');
  });
});

describe('GET /api/reviews', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getReviewsForSubjectServer).mockResolvedValue({
      reviews: [],
      total: 0,
      nextOffset: null,
    });
  });

  it('requires a valid subject', async () => {
    const res = await GET(new Request('http://localhost/api/reviews?subject_type=listing'));
    expect(res.status).toBe(400);
  });

  it('pages through a subject, clamping the page size', async () => {
    const res = await GET(
      new Request(
        `http://localhost/api/reviews?subject_type=shop&subject_id=${ORDER_ID}&offset=6&limit=500`,
      ),
    );
    expect(res.status).toBe(200);
    expect(getReviewsForSubjectServer).toHaveBeenCalledWith('shop', ORDER_ID, {
      offset: 6,
      limit: 24,
    });
  });
});
