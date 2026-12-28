import type { CreateReviewInput } from '@/features/reviews/types/review';

/** Matches the `reviews.body` CHECK constraint in the migration. */
export const REVIEW_BODY_MAX = 1000;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ParseReviewResult =
  | { ok: true; data: CreateReviewInput }
  | { ok: false; error: string };

/**
 * Validate a `POST /api/reviews` body. Pure: no database, no moderation. Blank text is stored as
 * no text, so a star-only review is a first-class review rather than one with an empty string.
 */
export function parseReviewInput(input: unknown): ParseReviewResult {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { ok: false, error: 'Send the review as a JSON object.' };
  }

  const { order_id, rating, body } = input as Record<string, unknown>;

  if (typeof order_id !== 'string' || !UUID_PATTERN.test(order_id)) {
    return { ok: false, error: 'Choose the order you are reviewing.' };
  }

  if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: 'Pick a rating from one to five stars.' };
  }

  let text: string | null = null;
  if (body !== undefined && body !== null) {
    if (typeof body !== 'string') {
      return { ok: false, error: 'The review text must be plain text.' };
    }
    const trimmed = body.trim();
    if (trimmed.length > REVIEW_BODY_MAX) {
      return { ok: false, error: 'Keep the review under 1,000 characters.' };
    }
    text = trimmed.length > 0 ? trimmed : null;
  }

  return { ok: true, data: { order_id, rating, body: text } };
}
