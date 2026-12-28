export const NOTIFICATIONS_PAGE_SIZE = 20;
/** Hard cap of GET /api/notifications — the route clamps `limit` to 100 (src/app/api/notifications/route.ts). */
export const NOTIFICATIONS_MAX = 100;
/** Prefix of every list entry — the mark-read hooks patch all of them with `setQueriesData`. */
export const NOTIFICATIONS_LIST_KEY_PREFIX = ['notifications', 'list'] as const;
export const NOTIFICATIONS_UNREAD_KEY = ['notifications', 'unread-count'] as const;

/** `['notifications', 'list', limit]` with `limit` clamped to NOTIFICATIONS_MAX. */
export function notificationsListKey(limit: number): readonly ['notifications', 'list', number] {
  return [...NOTIFICATIONS_LIST_KEY_PREFIX, Math.min(limit, NOTIFICATIONS_MAX)] as const;
}
