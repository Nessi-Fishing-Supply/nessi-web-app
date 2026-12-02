/**
 * Turns what a shopper typed into a `to_tsquery` string where every word is a prefix match, so
 * "ree" finds reels and "penn batt" finds the Penn Battle. Words are ANDed. Anything that is not
 * a letter or digit is dropped first, which also strips every tsquery operator (`& | ! ( ) : *`),
 * so the result can never be a malformed query. Returns `null` when no word is left.
 */
export function buildPrefixTsQuery(input: string): string | null {
  const words = input.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  if (!words?.length) return null;
  return words.map((word) => `${word}:*`).join(' & ');
}

/**
 * Makes a term safe to splice into a PostgREST `or=(title.ilike.%term%,…)` filter: commas and
 * parentheses would end the expression, `"` would open PostgREST value quoting, and `%`, `_`, `*`
 * and `\` would act as wildcards or escapes. Returns `''` when nothing searchable is left.
 */
export function sanitizeIlikeTerm(input: string): string {
  return input
    .replace(/[,()%*_"\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
