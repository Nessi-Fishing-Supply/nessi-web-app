/** The invite's accept link, on the configured app URL or, failing that, the request's origin. */
export function inviteUrl(request: Request, token: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  return `${base.replace(/\/$/, '')}/invite/${token}`;
}
