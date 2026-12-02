import { describe, expect, it } from 'vitest';
import { FetchError } from '@/libs/fetch-error';
import { listingActionErrorDescription } from '../listing-action-error';

describe('listingActionErrorDescription', () => {
  it('passes on a refusal the server explained (409)', () => {
    const error = new FetchError(
      'A buyer is checking out with this right now. Try again in a few minutes.',
      409,
    );
    expect(listingActionErrorDescription(error)).toBe(
      'A buyer is checking out with this right now. Try again in a few minutes.',
    );
  });

  it('keeps the generic line for anything else', () => {
    expect(listingActionErrorDescription(new FetchError('boom', 500))).toBe('Please try again.');
    expect(listingActionErrorDescription(new Error('offline'))).toBe('Please try again.');
  });
});
