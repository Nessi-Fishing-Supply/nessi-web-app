/**
 * Same-origin path check used by AuthQueryListener for `?returnTo=`.
 * Input is the already-decoded searchParams value. Returns the path when it is
 * safe to navigate to, otherwise null (failures are dropped silently).
 */
export function sanitizeReturnTo(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  if (!raw.startsWith('/')) return null;
  if (raw.startsWith('//')) return null;
  if (raw.includes('\\')) return null;
  if (raw.includes('://')) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return null;
  return raw;
}
