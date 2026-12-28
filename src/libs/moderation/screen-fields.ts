import { logModerationFlag } from './log-flag';
import { scanText } from './text-filter';
import type { ModerationContext } from './types';

interface ScreenOptions {
  /** Field name to what the person knows it as: `{ shop_name: 'shop name' }`. */
  labels: Record<string, string>;
  context: ModerationContext;
  /** Who wrote it. Null before an account exists: the text is refused but there is no one to log. */
  memberId: string | null;
  sourceId?: string | null;
}

/** The text in a stored value: a string, or every string in a list or a set of attributes. */
function textOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return Object.values(value).map(textOf).join('\n');
  return '';
}

/**
 * Checks the named fields for language Nessi refuses, and logs what it finds. Returns the message
 * to answer with (status 422), or null when everything may be saved. It never edits the text:
 * taking out contact details is `scanText`'s `redact`, which a route applies itself.
 */
export function findRefusedField(
  fields: Record<string, unknown>,
  { labels, context, memberId, sourceId }: ScreenOptions,
): string | null {
  for (const [field, label] of Object.entries(labels)) {
    const text = textOf(fields[field]);
    if (!text.trim() || scanText(text, context).action !== 'block') continue;
    if (memberId) {
      void logModerationFlag({
        memberId,
        context,
        action: 'block',
        originalContent: text,
        sourceId,
      });
    }
    return `The ${label} has language we don’t allow on Nessi. Change it, then try again.`;
  }
  return null;
}
