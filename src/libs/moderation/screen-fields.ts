import { logModerationFlag } from './log-flag';
import { refusalFor, textOf } from './refusal';
import type { ModerationContext } from './types';

interface ScreenOptions {
  /** Field name to what the person knows it as: `{ shop_name: 'shop name' }`. */
  labels: Record<string, string>;
  context: ModerationContext;
  /** Who wrote it. Null before an account exists: the text is refused but there is no one to log. */
  memberId: string | null;
  sourceId?: string | null;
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
    const refusal = refusalFor(fields[field], label, context);
    if (!refusal) continue;
    if (memberId) {
      void logModerationFlag({
        memberId,
        context,
        action: 'block',
        originalContent: textOf(fields[field]),
        sourceId,
      });
    }
    return refusal;
  }
  return null;
}
