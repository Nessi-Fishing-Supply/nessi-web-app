import { isOffensive } from './offensive';
import type { ModerationContext } from './types';

/** The text in a stored value: a string, or every string in a list or a set of attributes. */
export function textOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return Object.values(value).map(textOf).join('\n');
  return '';
}

/**
 * Why a value cannot be saved, or null. No logging and no server code, so a form can say it beside
 * the field while the person types; the route asks the same question again and records it.
 * `label` is what the person knows the field as: "title".
 */
export function refusalFor(
  value: unknown,
  label: string,
  context: ModerationContext,
): string | null {
  const text = textOf(value);
  if (!text.trim() || !isOffensive(text, context)) return null;
  return `The ${label} has language we don’t allow on Nessi. Change it, then try again.`;
}
