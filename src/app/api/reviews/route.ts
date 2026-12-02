import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { scanText, logModerationFlag } from '@/libs/moderation';
import { parseReviewInput } from '@/features/reviews/validations/review';
import { getReviewEligibility } from '@/features/reviews/utils/review-eligibility';
import {
  createReviewServer,
  getOrderForReviewServer,
  getReviewByOrderServer,
  getReviewsForSubjectServer,
  ReviewAlreadyExistsError,
  REVIEWS_PAGE_SIZE,
  REVIEWS_PAGE_SIZE_MAX,
} from '@/features/reviews/services/review-server';
import type { ReviewSubjectType } from '@/features/reviews/types/review';

const PUBLIC_CACHE_HEADERS = { 'Cache-Control': 'public, max-age=0, s-maxage=60' } as const;

function toInt(value: string | null, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

// Read a seller's or shop's reviews, newest first, a page at a time
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const subjectType = params.get('subject_type');
  const subjectId = params.get('subject_id');

  if ((subjectType !== 'member' && subjectType !== 'shop') || !subjectId) {
    return NextResponse.json(
      { error: 'Choose a member or shop to read reviews for.' },
      { status: 400 },
    );
  }

  const offset = toInt(params.get('offset'), 0);
  const limit = Math.min(
    Math.max(toInt(params.get('limit'), REVIEWS_PAGE_SIZE), 1),
    REVIEWS_PAGE_SIZE_MAX,
  );

  try {
    const page = await getReviewsForSubjectServer(subjectType as ReviewSubjectType, subjectId, {
      offset,
      limit,
    });
    return NextResponse.json(page, { headers: PUBLIC_CACHE_HEADERS });
  } catch (error) {
    console.error('Error loading reviews:', error);
    return NextResponse.json({ error: 'Failed to load reviews' }, { status: 500 });
  }
}

// Buyer leaves a star rating and optional review on a completed order
export async function POST(req: Request) {
  try {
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

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Send the review as a JSON object.' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    const parsed = parseReviewInput(raw);
    if (!parsed.ok) {
      return NextResponse.json(
        { error: parsed.error },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }
    const input = parsed.data;

    const [order, existing] = await Promise.all([
      getOrderForReviewServer(input.order_id),
      getReviewByOrderServer(input.order_id),
    ]);

    const eligibility = getReviewEligibility({ order, userId: user.id, hasReview: !!existing });
    if (!eligibility.eligible) {
      return NextResponse.json(
        { error: eligibility.message },
        { status: eligibility.httpStatus, headers: AUTH_CACHE_HEADERS },
      );
    }

    // Same treatment as profile text: block refuses, redact saves the cleaned text, nudges pass.
    if (input.body) {
      const scan = scanText(input.body, 'review');
      if (scan.action === 'block') {
        void logModerationFlag({
          memberId: user.id,
          context: 'review',
          action: 'block',
          originalContent: scan.originalContent,
          sourceId: input.order_id,
        });
        return NextResponse.json(
          { error: 'Your review contains language that breaks our community guidelines.' },
          { status: 422, headers: AUTH_CACHE_HEADERS },
        );
      }
      if (scan.action === 'redact' && scan.filteredContent) {
        void logModerationFlag({
          memberId: user.id,
          context: 'review',
          action: 'redact',
          originalContent: scan.originalContent,
          filteredContent: scan.filteredContent,
          sourceId: input.order_id,
        });
        input.body = scan.filteredContent;
      }
    }

    const review = await createReviewServer(user.id, input);
    void import('@/features/notifications/services/review-notify-server').then((m) =>
      m.notifyReviewReceived(input.order_id),
    );
    return NextResponse.json(review, { status: 201, headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    if (error instanceof ReviewAlreadyExistsError) {
      return NextResponse.json(
        { error: error.message },
        { status: 409, headers: AUTH_CACHE_HEADERS },
      );
    }
    console.error('Error creating review:', error);
    return NextResponse.json(
      { error: 'Failed to save your review' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}
