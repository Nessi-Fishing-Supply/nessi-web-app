/**
 * Ending a sentence with a name. Names can carry their own period ("Kyle's Creek Co."), so a
 * sentence that ends on one must not add a second ("…Creek Co..").
 */
const ENDS_SENTENCE = /[.!?…]$/;

/** The sentence, closed with a period unless it already ends with one (or ! ? …). */
export function endSentence(text: string): string {
  const trimmed = text.trimEnd();
  return ENDS_SENTENCE.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** The punctuation to render after a name that ends a sentence in JSX: '.' or nothing. */
export function periodAfter(name: string): string {
  return ENDS_SENTENCE.test(name.trimEnd()) ? '' : '.';
}
