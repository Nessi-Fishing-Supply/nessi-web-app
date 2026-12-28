import type { GearBrand, GearLibrary, GearModel } from '@/features/listings/config/gear-library';

/** Letters and digits only: "St. Croix", "st croix" and "StCroix" are one name. */
export const squash = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]/g, '');

const ROMAN: Record<string, string> = {
  ii: '2',
  iii: '3',
  iv: '4',
  v: '5',
  vi: '6',
  vii: '7',
  viii: '8',
};

/** The other way to write a numbered model: "Battle III" and "Battle 3". */
export const withDigits = (name: string) =>
  name.replace(/(?<=\s)[IV]+$/, (numeral) => ROMAN[numeral.toLowerCase()] ?? numeral);

/** How many single-letter slips (add, drop, change, swap) part two words; `max + 1` is "too many". */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let older: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
      row[j] = Math.min(
        previous[j] + 1,
        row[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
        swapped ? older[j - 2] + 1 : Infinity,
      );
      best = Math.min(best, row[j]);
    }
    if (best > max) return max + 1;
    older = previous;
    previous = row;
  }
  return previous[b.length];
}

/** The part of a model name before its number: "Pescador 10" → "Pescador". */
export const stemOf = (name: string) => name.replace(/(?:[\s-]+\d[^\s]*)+$/, '');

/** Letters people swap by ear. */
const byEar = (key: string) => key.replace(/ph/g, 'f').replace(/ck/g, 'k');

const digitsOf = (text: string) => text.replace(/\D/g, '');

/** Slips allowed in a word this long. Short words are too close to each other to guess at. */
const slipsAllowed = (length: number) => (length < 5 ? 0 : length < 7 ? 1 : 2);

/** The nearest of `names` to `key`, when it is a likely misspelling. Numbers are never guessed. */
export function nearest<T>(key: string, names: Iterable<[string, T]>): T | null {
  // Four letters are too few to guess from, unless one was simply left out: "sims" is Simms.
  const max = key.length === 4 ? 1 : slipsAllowed(key.length);
  if (max === 0) return null;
  const heard = byEar(key);
  let found: T | null = null;
  let best = max + 1;
  for (const [name, value] of names) {
    // A first letter is rarely the slip, and holding to it keeps "Boss" from becoming "Ross".
    if (name[0] !== key[0] || digitsOf(name) !== digitsOf(key)) continue;
    if (key.length === 4 && name.length !== 5) continue;
    const limit = Math.min(max, slipsAllowed(name.length));
    const distance = Math.min(
      editDistance(key, name, limit),
      editDistance(heard, byEar(name), limit),
    );
    if (distance <= limit && distance < best) {
      best = distance;
      found = value;
    }
  }
  return found;
}

export interface GearIndex {
  library: GearLibrary;
  /** Squashed brand name or alias → brand. */
  brands: Map<string, GearBrand>;
  /** Squashed model name → every brand that makes one, `null` for a pattern of no brand. */
  models: Map<string, { brand: GearBrand | null; model: GearModel }[]>;
  /** Every word the library uses, and how many brands use it. A real word is never "corrected". */
  words: Map<string, number>;
  /** What sets one kind from another: "spinning", "fly", but not "rod", which most share. */
  kindWords: Set<string>;
}

const indexes = new WeakMap<GearLibrary, GearIndex>();

export function indexGear(library: GearLibrary): GearIndex {
  const cached = indexes.get(library);
  if (cached) return cached;
  const index: GearIndex = {
    library,
    brands: new Map(),
    models: new Map(),
    words: new Map(),
    kindWords: new Set(),
  };
  let heard = new Set<string>();
  const learn = (text: string) => {
    for (const word of text.split(/[\s/-]+/).map(squash)) {
      if (heard.has(word)) continue;
      heard.add(word);
      index.words.set(word, (index.words.get(word) ?? 0) + 1);
    }
  };
  const addModel = (brand: GearBrand | null, model: GearModel) => {
    const key = squash(model.name);
    index.models.set(key, [...(index.models.get(key) ?? []), { brand, model }]);
    learn(model.name);
    for (const kind of model.kinds) {
      learn(kind);
      kind
        .split(' ')
        .slice(0, -1)
        .forEach((word) => index.kindWords.add(squash(word)));
    }
  };
  for (const brand of library.brands) {
    heard = new Set();
    for (const name of [brand.name, ...brand.aliases]) {
      if (!index.brands.has(squash(name))) index.brands.set(squash(name), brand);
    }
    learn(brand.name);
    brand.models.forEach((model) => addModel(brand, model));
  }
  heard = new Set();
  library.patterns.forEach((model) => addModel(null, model));
  indexes.set(library, index);
  return index;
}

/** A name found in a title: which words it took up, and whether they were spelled another way. */
export interface Match<T> {
  value: T;
  start: number;
  length: number;
  exact: boolean;
}

/** The longest run of `keys`, up to five words, that `find` knows. Earlier and longer wins. */
export function findRun<T>(
  keys: string[],
  find: (run: string, start: number, length: number) => T | null,
  taken: (index: number) => boolean = () => false,
): Omit<Match<T>, 'exact'> | null {
  for (let length = Math.min(5, keys.length); length > 0; length--) {
    for (let start = 0; start + length <= keys.length; start++) {
      let free = true;
      for (let i = start; i < start + length; i++) if (taken(i)) free = false;
      if (!free) continue;
      const value = find(keys.slice(start, start + length).join(''), start, length);
      if (value) return { value, start, length };
    }
  }
  return null;
}
