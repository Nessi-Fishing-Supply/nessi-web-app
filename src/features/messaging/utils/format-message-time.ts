/** One clock format for every message in a thread: "9:05 AM", "3:16 PM" (audit SB-P2). */
import { formatTime } from '@/features/shared/utils/dates';
export function formatMessageTime(dateStr: string): string {
  return formatTime(dateStr);
}
