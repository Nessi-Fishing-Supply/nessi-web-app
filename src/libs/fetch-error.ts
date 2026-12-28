export class FetchError extends Error {
  status: number;
  /** The `code` field of the JSON error body, when the API sent one. */
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'FetchError';
    this.status = status;
    this.code = code;
  }
}

/**
 * True only when the API says the member's access to the context shop is gone. Every other 403
 * (a role lacking one permission, someone else's order) is an answer about one action, not a
 * revocation (audit SS-B6).
 */
export function isShopAccessRevoked(error: unknown): boolean {
  return (
    error instanceof FetchError && error.status === 403 && error.code === 'SHOP_ACCESS_REVOKED'
  );
}

/**
 * The API's own words when it read the text and will not store it (422: refused language). Trying
 * again cannot help, so the person needs this instead of a generic "try again". Null otherwise.
 */
export function refusalMessage(error: unknown): string | null {
  return error instanceof FetchError && error.status === 422 ? error.message : null;
}
