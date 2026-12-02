import type { RedactedKind } from '@/libs/moderation';

const KIND_LABELS: Record<RedactedKind, string> = {
  phone: 'a phone number',
  email: 'an email address',
  address: 'a street address',
  card: 'a card number',
};

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * What the sender is told when the safety filter takes something out of their message (audit
 * SB-S13): what was removed, and why it matters to them.
 */
export function redactionNote(kinds: readonly RedactedKind[]): string {
  const labels = [...new Set(kinds)].map((kind) => KIND_LABELS[kind]).filter(Boolean);
  const what = labels.length > 0 ? joinList(labels) : 'contact details';
  return `We removed ${what} from this message. Keep contact and payment on Nessi so your purchase stays covered by buyer protection.`;
}
