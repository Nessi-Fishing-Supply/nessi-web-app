import { formatRelative } from '@/features/shared/utils/dates';

/** "just now", "3 hours ago", "2 weeks ago", then the date: the shared relative format. */
export function getRelativeTime(dateString: string): string {
  return formatRelative(dateString);
}
