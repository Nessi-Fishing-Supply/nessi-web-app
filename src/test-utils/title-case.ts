/**
 * Nessi Title Case: the one converter and checker behind the capitalization rule (root
 * `AGENTS.md`, "Capitalization"; decided 2026-12-28). Test-only: the guards in
 * `src/test-utils/__tests__/title-case-labels.test.ts` and `src/libs/ui-copy/scan-ui-copy.ts`
 * read it, so a label and the rule cannot drift apart. Nothing in the app imports it.
 *
 *   titleCase('Add to cart')            // 'Add to Cart'
 *   isTitleCase('Sign In to Check Out') // true
 *   looksLikeSentence('Pay now.')       // true: a sentence keeps sentence case
 *
 * The style: capitalize every word except articles, coordinating conjunctions and prepositions
 * of four letters or fewer; always capitalize the first and the last word of a phrase (a colon,
 * a dash, a lone slash or a bracket starts a new one) and the particle of a phrasal verb (Sign
 * In, Check Out, Set Up). Brand
 * spellings, acronyms, anything with a digit and a unit after a number are left alone.
 */
const SMALL = new Set([
  'a',
  'an',
  'the',
  'and',
  'but',
  'or',
  'nor',
  'for',
  'so',
  'yet',
  'as',
  'at',
  'by',
  'in',
  'of',
  'on',
  'per',
  'to',
  'up',
  'via',
  'vs',
  'vs.',
  'with',
  'from',
  'into',
  'onto',
  'over',
  'than',
  'off',
]);

/** A verb and the particles that belong to it: "Sign In", "Log Out", "Check Out", "Set Up". */
const PHRASAL: Record<string, string[]> = {
  sign: ['in', 'out', 'up'],
  signed: ['in', 'out', 'up'],
  log: ['in', 'out'],
  logged: ['in', 'out'],
  check: ['out', 'in'],
  set: ['up'],
  setting: ['up'],
  opt: ['in', 'out'],
  turn: ['on', 'off'],
  turned: ['on', 'off'],
  pick: ['up'],
  zoom: ['in', 'out'],
  back: ['up'],
  sold: ['out'],
  follow: ['up'],
  sell: ['out'],
  mark: ['off'],
  cash: ['out'],
  reach: ['out'],
  find: ['out'],
  fill: ['in', 'out'],
};

const UNITS = new Set([
  'lb',
  'lbs',
  'oz',
  'ft',
  'in',
  'wt',
  'mm',
  'cm',
  'yd',
  'yds',
  'mi',
  'px',
  'kb',
  'mb',
]);

const KEEP = new Set(['iPhone', 'iPad', 'iOS', 'eBay', 'macOS', 'e.g.', 'i.e.']);

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** A token nobody re-cases: it has a digit or an inner capital, is all capitals, or is listed. */
const frozen = (word: string) =>
  KEEP.has(word) || /\d/.test(word) || /^[A-Z0-9&]{2,}s?$/.test(word) || /[a-z][A-Z]/.test(word);

interface Position {
  first: boolean;
  last: boolean;
  previous: string;
  afterBreak: boolean;
}

function caseWord(token: string, { first, last, previous, afterBreak }: Position): string {
  // Leading and trailing punctuation stay where they are; only the core is re-cased.
  const [, pre = '', core = '', post = ''] =
    token.match(/^([^A-Za-z0-9]*)(.*?)([^A-Za-z0-9]*)$/) ?? [];
  if (!core || frozen(core)) return token;

  if (core.includes('-')) {
    const parts = core.split('-');
    const cased = parts.map((part, index) => {
      if (frozen(part)) return part;
      const inner = index > 0 && index < parts.length - 1;
      return inner && SMALL.has(part.toLowerCase()) ? part.toLowerCase() : cap(part);
    });
    return pre + cased.join('-') + post;
  }
  if (core.includes('/')) {
    return (
      pre +
      core
        .split('/')
        .map((part) => (frozen(part) ? part : cap(part)))
        .join('/') +
      post
    );
  }

  const lower = core.toLowerCase();
  const previousCore = previous.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
  if (UNITS.has(lower) && /\d$/.test(previousCore)) return pre + lower + post;
  if (first || last || afterBreak) return pre + cap(core) + post;
  if (PHRASAL[previousCore]?.includes(lower)) return pre + cap(core) + post;
  if (SMALL.has(lower)) return pre + lower + post;
  return pre + cap(core) + post;
}

/** The Title Case form of a label. Whitespace, punctuation and frozen tokens are kept as given. */
export function titleCase(text: string): string {
  const tokens = text.split(/(\s+)/);
  const words = tokens.filter((token) => token.trim());
  let index = 0;
  let previous = '';
  return tokens
    .map((token) => {
      if (!token.trim()) return token;
      const next = words[index + 1];
      const out = caseWord(token, {
        first: index === 0,
        // The word before a bracket ends its phrase: "8:1 and Up (Fastest)".
        last: next === undefined || next.startsWith('('),
        previous,
        // A colon, a dash, a bracket, a divider or a lone slash starts a new phrase:
        // "Price: Low to High", "Poor / For Parts".
        afterBreak: /[:—–(|·]$/.test(previous) || previous === '/' || /^[("“]/.test(token),
      });
      previous = token;
      index += 1;
      return out;
    })
    .join('');
}

export const isTitleCase = (text: string): boolean => titleCase(text) === text;

/** A full sentence keeps sentence case: it ends in . ! ? …, holds two sentences, or runs long. */
export const looksLikeSentence = (text: string): boolean =>
  /[.!?…]["”’)]?$/.test(text.trim()) ||
  /[.!?]\s+[A-Z]/.test(text) ||
  text.trim().split(/\s+/).length > 9;
