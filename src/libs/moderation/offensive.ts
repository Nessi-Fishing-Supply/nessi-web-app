import {
  ALLOWED_NAMES,
  ALLOWED_PHRASES,
  BLOCKED_PHRASES,
  EXPLICIT_BLOCKLIST,
  PROFANITY,
} from './config/blocklist';
import type { ModerationContext } from './types';

/** Characters that draw nothing: zero-width spaces and joiners, soft hyphens, direction marks. */
const INVISIBLE_RE = /[\u00AD\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;
const ACCENT_RE = /\p{M}/gu;

/** Three or more single letters with something between them: "s.e.x", "s l a v e". */
const SPACED_OUT_RE = /(?<![a-z])[a-z](?:[\s._-][a-z]){2,}(?![a-z])/g;

const LOOKALIKES: Record<string, string> = {
  '0': 'o',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
};

/** Any run of separators, or none. */
const GAP = '[\\s\\W_]*';

/**
 * A plain word as a pattern that survives stretching ("slaaave") and starring ("sl*ve"). The first
 * and last letters must be there; a double letter must be at least double, so "Niger" is a river.
 */
function wordPattern(word: string): string {
  const runs = word.match(/(.)\1*/g) ?? [];
  return runs
    .map((run, i) => {
      const letters = `${run[0]}{${run.length},}`;
      const edge = i === 0 || i === runs.length - 1;
      return edge ? letters : `(?:${letters}|\\*{1,${run.length}})`;
    })
    .join('');
}

/** Compiles an entry of the config: words, spaces, and `(a|b)` choices with an optional `?`. */
function phrasePattern(phrase: string): string {
  const parts = phrase.match(/\([^)]*\)\??|[^\s()]+/g) ?? [];
  let pattern = '';
  let gapPending = false;
  for (const part of parts) {
    const choice = part.startsWith('(');
    const optional = part.endsWith('?');
    const body = choice
      ? `(?:${part
          .replace(/^\(|\)\??$/g, '')
          .split('|')
          .map((option) => option.split(' ').map(wordPattern).join(GAP))
          .join('|')})`
      : wordPattern(part);
    if (!optional) {
      pattern += `${gapPending ? GAP : ''}${body}`;
      gapPending = true;
    } else if (gapPending) {
      pattern += `(?:${GAP}${body})?`;
    } else {
      pattern += `(?:${body}${GAP})?`;
    }
  }
  return pattern;
}

/** Letters are the only boundary that counts: "whore69" is caught, "firecracker" is one word. */
const compile = (patterns: string[]) =>
  new RegExp(`(?<![a-z])(?:${patterns.join('|')})(?![a-z])`, 'g');

const ALLOWED_RE = compile(ALLOWED_PHRASES.map(phrasePattern));
const SEVERE_RE = compile([
  ...EXPLICIT_BLOCKLIST.map((word) => `${wordPattern(word)}[sz]?`),
  ...BLOCKED_PHRASES.map((phrase) => `${phrasePattern(phrase)}[sz]?`),
]);
const PROFANITY_RE = compile(PROFANITY.map(phrasePattern));

/** The text as written, then with digits and symbols read as the letters they stand in for. */
function readings(content: string): string[] {
  let text = content.toLowerCase().normalize('NFC');
  for (const name of ALLOWED_NAMES) text = text.replaceAll(name, ' ');
  text = text.normalize('NFKD').replace(ACCENT_RE, '').replace(INVISIBLE_RE, '');

  // Only inside a word that has a letter in it: a price or a size is left as a number.
  const spell = (one: string) =>
    text.replace(/[a-z0-9@$!]+/g, (word) =>
      /[a-z]/.test(word)
        ? word
            .replace(/[03457@$]/g, (char) => LOOKALIKES[char] ?? char)
            .replace(/[1!](?=[a-z])/g, one)
        : word,
    );

  return [...new Set([text, spell('i'), spell('l')])].map((reading) =>
    reading.replace(SPACED_OUT_RE, (run) => run.replace(/[^a-z]/g, '')),
  );
}

/** Whether the text holds language Nessi refuses in this place. */
export function isOffensive(content: string, context: ModerationContext): boolean {
  return readings(content).some((reading) => {
    const text = reading.replace(ALLOWED_RE, ' . ');
    return text.search(SEVERE_RE) >= 0 || (context !== 'message' && text.search(PROFANITY_RE) >= 0);
  });
}
