import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { getReviewEligibility } from '@/features/reviews/utils/review-eligibility';
import {
  getOrderForReviewServer,
  getReviewByOrderServer,
} from '@/features/reviews/services/review-server';
import type { OrderReviewState } from '@/features/reviews/types/review';

// Show the buyer their review of an order, or whether they can still leave one
export async function GET(_req: Request, { params }: { params: Promise<{ order_id: string }> }) {
  try {
    const { order_id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: AUTH_CACHE_HEADERS },
      );
    }

    const [order, review] = await Promise.all([
      getOrderForReviewServer(order_id),
      getReviewByOrderServer(order_id),
    ]);

    if (!order) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404, headers: AUTH_CACHE_HEADERS },
      );
    }

    const eligibility = getReviewEligibility({ order, userId: user.id, hasReview: !!review });
    const body: OrderReviewState = { review, eligible: eligibility.eligible };
    return NextResponse.json(body, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error loading order review:', error);
    return NextResponse.json(
      { error: 'Failed to load review' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}
