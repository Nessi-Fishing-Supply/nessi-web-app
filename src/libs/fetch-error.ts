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
