function appBase(request: Request): string {
  return (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/$/, '');
}

/** The invite's accept link, on the configured app URL or, failing that, the request's origin. */
export function inviteUrl(request: Request, token: string): string {
  return `${appBase(request)}/invite/${token}`;
}

/** The ownership transfer's accept link, built the same way. */
export function transferUrl(request: Request, token: string): string {
  return `${appBase(request)}/shop/transfer/${token}`;
}
