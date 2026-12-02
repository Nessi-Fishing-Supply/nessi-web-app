import { describe, it, expect } from 'vitest';
import { parseReviewInput, REVIEW_BODY_MAX } from '../review';

const ORDER_ID = '0b5a3c1e-2f4d-4a6b-8c9d-0e1f2a3b4c5d';

describe('parseReviewInput', () => {
  it('accepts a rating with text and trims the text', () => {
    const result = parseReviewInput({
      order_id: ORDER_ID,
      rating: 5,
      body: '  Reel was spotless.  ',
    });
    expect(result).toEqual({
      ok: true,
      data: { order_id: ORDER_ID, rating: 5, body: 'Reel was spotless.' },
    });
  });

  it('treats missing, null and blank text as no text', () => {
    for (const body of [undefined, null, '', '   ']) {
      const result = parseReviewInput({ order_id: ORDER_ID, rating: 4, body });
      expect(result).toEqual({ ok: true, data: { order_id: ORDER_ID, rating: 4, body: null } });
    }
  });

  it('rejects a body that is not an object', () => {
    expect(parseReviewInput(null).ok).toBe(false);
    expect(parseReviewInput('rating=5').ok).toBe(false);
  });

  it('rejects a missing or malformed order id', () => {
    expect(parseReviewInput({ rating: 5 }).ok).toBe(false);
    expect(parseReviewInput({ order_id: 'not-a-uuid', rating: 5 }).ok).toBe(false);
  });

  it('rejects ratings outside 1 to 5, fractions and non-numbers', () => {
    for (const rating of [0, 6, -1, 4.5, '5', null, undefined, Number.NaN]) {
      const result = parseReviewInput({ order_id: ORDER_ID, rating });
      expect(result.ok).toBe(false);
    }
  });

  it('accepts every whole rating from 1 to 5', () => {
    for (const rating of [1, 2, 3, 4, 5]) {
      expect(parseReviewInput({ order_id: ORDER_ID, rating }).ok).toBe(true);
    }
  });

  it('rejects text that is not a string', () => {
    expect(parseReviewInput({ order_id: ORDER_ID, rating: 5, body: 42 }).ok).toBe(false);
  });

  it('rejects text over the limit, measured after trimming', () => {
    const atLimit = 'a'.repeat(REVIEW_BODY_MAX);
    expect(parseReviewInput({ order_id: ORDER_ID, rating: 5, body: `  ${atLimit}  ` }).ok).toBe(
      true,
    );
    const over = parseReviewInput({ order_id: ORDER_ID, rating: 5, body: `${atLimit}a` });
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.error).toMatch(/1,000 characters/);
  });
});
