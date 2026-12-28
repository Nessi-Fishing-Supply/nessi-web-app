import { formatAttributeValue } from '@/features/listings/config/attribute-display';
import {
  getCategoryAttributes,
  type ListingAttributes,
} from '@/features/listings/config/attributes';

/** What the sell flow says about a title that will be hard to find. Advice, never a refusal. */
export interface TitleAdvice {
  /** One or two sentences: what the title is missing. */
  message: string;
  /**
   * A fuller title made of the seller's own words and the item details they filled in. `null`
   * when there is nothing to build it from; the message then carries an example instead.
   */
  suggestion: string | null;
}

export const TITLE_MAX_LENGTH = 80;

interface Recipe {
  /** Attribute keys in the order a title says them. `=Word` is the noun, said in its place. */
  parts: readonly string[];
  example: string;
}

const RECIPES: Record<string, Recipe> = {
  rods: {
    parts: ['length_ft', 'power', 'rod_type', '=Rod'],
    example: 'St. Croix Triumph 7 ft Medium Spinning Rod',
  },
  reels: {
    parts: ['size', 'reel_type', '=Reel'],
    example: 'Shimano Stradic FL 2500 Spinning Reel',
  },
  lures: {
    parts: ['color', 'lure_type', 'weight_oz'],
    example: 'Rapala DT-6 Crankbait, Sexy Shad',
  },
  flies: {
    parts: ['pattern', 'fly_type', '=Fly', 'hook_size'],
    example: 'Parachute Adams Dry Flies #16, Lot of 12',
  },
  tackle: { parts: ['size', 'tackle_type'], example: 'Plano 3700 Tackle Box' },
  line: {
    parts: ['test_lb', 'line_type', '=Line', 'length_yd'],
    example: 'PowerPro 20 lb Braid, 300 yd',
  },
  apparel: { parts: ['fit', 'size', 'apparel_type'], example: 'Simms G3 Guide Waders, Men’s L' },
  electronics: { parts: ['screen_in', 'device_type'], example: 'Garmin Striker 4 Fish Finder' },
  watercraft: {
    parts: ['length_ft', 'watercraft_type'],
    example: 'Old Town Sportsman 10 ft Kayak',
  },
  other: { parts: [], example: 'Frabill Landing Net, 20 in Hoop' },
};

/** Words that say nothing a buyer could search for. */
const FILLER = new Set(
  (
    'a an and the my our for of with in on to sale selling sell used new nice good great old ' +
    'fishing fish gear stuff item items thing things misc lot lots some piece pieces set ' +
    'rod rods pole poles reel reels lure lures bait baits fly flies tackle box line lines ' +
    'apparel clothes clothing electronics boat boats watercraft other'
  ).split(' '),
);

const bare = (word: string) => word.toLowerCase().replace(/[^a-z0-9]/g, '');

/** A word typed all in lower case gets a capital; anything else is left as the seller wrote it. */
const capitalized = (word: string) =>
  /^[a-z]+$/.test(word) ? word.charAt(0).toUpperCase() + word.slice(1) : word;

/**
 * What to tell a seller about the title they typed, or `null` when it is fine.
 *
 * A title is hard to find when it has no word of its own: every word is filler ("used", "for
 * sale"), the name of the category ("rod") or one of the category's own options ("Spinning").
 * Brand and model are not fields here, so the title is the only place they can be said, and
 * they are what buyers type into search. A title with a word of its own that still leaves out
 * the details the seller filled in below it gets the lighter note.
 *
 * Length is deliberately not a rule: "Sage X 590-4" is a good title in twelve characters.
 */
export function adviseTitle({
  title,
  category,
  attributes = {},
}: {
  title: string;
  category: string | null | undefined;
  attributes?: ListingAttributes | null;
}): TitleAdvice | null {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;

  const recipe = RECIPES[category ?? ''] ?? RECIPES.other;
  const fields = getCategoryAttributes(category);

  const optionWords = new Set<string>();
  for (const field of fields) {
    if (field.kind !== 'select') continue;
    for (const option of field.options)
      option.split(/\s+/).forEach((w) => optionWords.add(bare(w)));
  }

  const own = words.filter((word) => {
    const key = bare(word);
    return key !== '' && !FILLER.has(key) && !optionWords.has(key);
  });

  // The filled-in details, as a title would say them, less any the title already has.
  const said = new Set(words.map(bare));
  const details: string[] = [];
  let missing = 0;
  for (const part of recipe.parts) {
    if (part.startsWith('=')) {
      const noun = part.slice(1);
      const already = details.some((d) => d.split(' ').some((w) => bare(w) === bare(noun)));
      if (!already) details.push(noun);
      continue;
    }
    const field = fields.find((f) => f.key === part);
    const text = field && formatAttributeValue(field, (attributes ?? {})[part]);
    if (!text) continue;
    if (text.split(' ').every((w) => said.has(bare(w)))) {
      // Said already, in the seller's words: keep theirs if it is one of their own words.
      if (!own.some((w) => bare(w) === bare(text))) details.push(text);
      continue;
    }
    details.push(text);
    missing += 1;
  }

  // A bare number ("2500") is a size, not a name: it is kept, but the title is still vague.
  const vague = own.every((w) => /^\d+$/.test(bare(w)));
  if (!vague && (missing === 0 || words.length >= 4)) return null;

  const detailWords = new Set(details.flatMap((d) => d.split(' ')).map(bare));
  const kept = own.filter((w) => !detailWords.has(bare(w))).map(capitalized);
  const hasDetails = details.some((d) => !recipe.parts.includes(`=${d}`));
  let suggestion: string | null = null;
  if (hasDetails) {
    const parts = [...kept, ...details];
    while (parts.length > 1 && parts.join(' ').length > TITLE_MAX_LENGTH) parts.pop();
    const built = parts.join(' ').slice(0, TITLE_MAX_LENGTH).trim();
    if (bare(built) !== bare(title)) suggestion = built;
  }

  if (vague) {
    return {
      message: suggestion
        ? 'Buyers search by brand and model. Add them to the front of this title.'
        : `Buyers search by brand and model. Add them, like “${recipe.example}”.`,
      suggestion,
    };
  }
  if (!suggestion) return null;
  return { message: 'Adding the size and type helps buyers tell it apart.', suggestion };
}
