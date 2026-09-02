/**
 * Same-origin path check used by AuthQueryListener for `?returnTo=`.
 * Input is the already-decoded searchParams value. Returns the path when it is
 * safe to navigate to, otherwise null (failures are dropped silently).
 *
 * Rejects any ASCII control character (the C0 range plus DEL) up front. The
 * WHATWG URL parser strips tab, CR and LF before parsing, so a value like
 * "/\t/evil.com" looks like a same-origin path to naive checks but resolves
 * to https://evil.com/ the moment it reaches `new URL()` or a browser
 * navigation — an open redirect. Rejecting the full control-character range,
 * not only the three characters the parser strips today, is the safe
 * direction: a legitimate in-app path never contains one, and it keeps this
 * guard correct even if parser stripping behaviour widens in the future.
 */
export function sanitizeReturnTo(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  if (/[\x00-\x1f\x7f]/.test(raw)) return null;
  if (!raw.startsWith('/')) return null;
  if (raw.startsWith('//')) return null;
  if (raw.includes('\\')) return null;
  if (raw.includes('://')) return null;
  return raw;
}
