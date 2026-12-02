import { FetchError } from '@/libs/fetch-error';

/**
 * The toast description when a seller's action on a listing fails. A 409 is a refusal the server
 * explained (a buyer checking out with it, for one), so its words are shown; anything else is a
 * failure the seller can only retry.
 */
export function listingActionErrorDescription(error: unknown): string {
  if (error instanceof FetchError && error.status === 409 && error.message) return error.message;
  return 'Please try again.';
}
