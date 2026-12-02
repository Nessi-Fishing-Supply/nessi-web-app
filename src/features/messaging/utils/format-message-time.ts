/** One clock format for every message in a thread: "9:05 AM", "3:16 PM" (audit SB-P2). */
export function formatMessageTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}
