import { formatAttributeValue } from '@/features/listings/config/attribute-display';
import {
  getCategoryAttributes,
  type ListingAttributes,
} from '@/features/listings/config/attributes';
import type { GearBrand, GearLibrary, GearModel } from '@/features/listings/config/gear-library';
import {
  findRun,
  indexGear,
  nearest,
  squash,
  stemOf,
  withDigits,
  type GearIndex,
} from './gear-match';

/** One title the seller can take with a tap. */
export interface TitleOption {
  /** What the button says: a whole title, or just the brand or model it adds. */
  label: string;
  title: string;
}

/**
 * What the sell flow says about a title that could be easier to find. Advice, never a refusal: it
 * is always a question or a hint, and the seller's own words are kept.
 */
export interface TitleAdvice {
  heading: string;
  message: string | null;
  options: TitleOption[];
}

export const TITLE_MAX_LENGTH = 80;
const MAX_OPTIONS = 6;

interface Recipe {
  /** Details said before the noun ("7 ft Medium" Spinning Rod) and after it (Waders, "Men's L"). */
  before: readonly string[];
  after: readonly string[];
  /** The attribute that names the kind, and the noun it goes with: "Spinning" → "Spinning Rod". */
  kind?: string;
  noun?: string;
  /** Words that already say what the thing is, so none is added. */
  nouns: string;
  example: string;
}

const RECIPES: Record<string, Recipe> = {
  rods: {
    before: ['length_ft', 'power'],
    after: [],
    kind: 'rod_type',
    noun: 'Rod',
    nouns: 'rod rods pole poles combo combos outfit outfits blank',
    example: 'St. Croix Triumph 7 ft Medium Spinning Rod',
  },
  reels: {
    before: ['size'],
    after: [],
    kind: 'reel_type',
    noun: 'Reel',
    nouns: 'reel reels baitcaster baitcasters combo combos spool spools outfit',
    example: 'Shimano Stradic FL 2500 Spinning Reel',
  },
  lures: {
    before: [],
    after: ['color', 'weight_oz'],
    kind: 'lure_type',
    nouns:
      'crankbait crankbaits jerkbait jerkbaits topwater jig jigs jighead jigheads spinnerbait spinnerbaits swimbait swimbaits spoon spoons spinner spinners lure lures bait baits worm worms grub grubs craw craws frog frogs popper poppers plug plugs tube tubes buzzbait chatterbait minnow minnows rig rigs',
    example: 'Rapala DT-6 Crankbait, Sexy Shad',
  },
  flies: {
    before: [],
    after: ['hook_size'],
    kind: 'fly_type',
    nouns: 'fly flies nymph nymphs streamer streamers popper poppers emerger emergers box',
    example: 'Parachute Adams Dry Flies #16, Lot of 12',
  },
  tackle: {
    before: [],
    after: ['size'],
    nouns:
      'box boxes bag bags hook hooks weight weights sinker sinkers pliers net nets holder holders tray trays backpack pack vise tool tools kit float floats swivel swivels rack downrigger auger shelter knife scale cooler',
    example: 'Plano 3700 Tackle Box',
  },
  line: {
    before: ['test_lb'],
    after: ['length_yd'],
    kind: 'line_type',
    nouns: 'line lines braid mono monofilament fluorocarbon fluoro leader leaders tippet backing',
    example: 'PowerPro 20 lb Braided Line, 300 yd',
  },
  apparel: {
    before: [],
    after: ['fit', 'size'],
    kind: 'apparel_type',
    nouns:
      'wader waders boot boots jacket jackets shirt shirts hoodie hoody hat hats cap gloves glove sunglasses glasses vest pack pants shorts bib bibs suit',
    example: "Simms G3 Guide Waders, Men's L",
  },
  electronics: {
    before: [],
    after: [],
    kind: 'device_type',
    nouns:
      'finder fishfinder chartplotter sonar transducer motor battery charger radio gps flasher camera anchor combo card',
    example: 'Garmin Striker 4 Fish Finder',
  },
  watercraft: {
    before: ['length_ft'],
    after: [],
    kind: 'watercraft_type',
    nouns: 'kayak kayaks canoe boat boats tube raft skiff pontoon motor outboard sup paddleboard',
    example: 'Old Town Sportsman 10 ft Kayak',
  },
  other: { before: [], after: [], nouns: '', example: 'Frabill Landing Net, 20 in Hoop' },
};

/** Attribute options that name two things at once cannot go in a title. */
const KIND_WORDS: Record<string, string | null> = {
  Braid: 'Braided Line',
  Fluorocarbon: 'Fluorocarbon Line',
  Monofilament: 'Monofilament Line',
  Wire: 'Wire Leader',
  'Fly line': 'Fly Line',
  Dry: 'Dry Fly',
  Wet: 'Wet Fly',
  Saltwater: 'Saltwater Fly',
};

/** Words that say nothing a buyer could search for. */
const FILLER = new Set(
  (
    'a an and the my our for of with in on to is it sale selling sell sold used new brand nice good ' +
    'great old vintage rare cheap excellent condition like mint fishing fish gear stuff item items ' +
    'thing things misc lot lots some piece pieces set sets works perfect obo price wow look must see'
  ).split(' '),
);

/** Brand names that are also ordinary words: only a brand when they open the title. */
const ORDINARY_BRANDS = new Set(
  (
    'star loop echo hatch case drake eagle peak bell swift phantom force guest star falcon storm ' +
    'optima lucky image evolution titan custom epic century canyon force classic stealth viking ' +
    'phoenix champion triton tracker ranger skeeter nitro mercury johnson browning martin taylor ' +
    'allen bradley walker griffin thompson regal boss favorite native bates mission abyss core duel ' +
    'gamma raven islander loon fins hogy atom believer challenger moonshine freedom live target power ' +
    'rooster tail gulp snakehead bucca halo ark ram interstate odyssey thomas williams johnson sutton'
  ).split(' '),
);

/** Model names too plain to say who made the thing. */
const PLAIN_MODELS = new Set(
  (
    'original classic standard custom premier signature deluxe guide series trout salmon bass black ' +
    'white red blue green gold silver pro elite lite light heavy big small mini micro max plus sport ' +
    'super magnum jumbo special special edition travel surf steelhead musky pike walleye crappie ' +
    'panfish catfish inshore offshore saltwater freshwater ice fly spinning casting trolling jigging ' +
    'topwater floating sinking deep shallow shad minnow worm craw frog tube grub popper spoon spinner ' +
    'jig hook box net bag pack boat fishing cat fire kong wind lake river creek trail stream shadow ' +
    'tournament professional performance tactical carbon graphite glass bamboo wood wooden steel ' +
    'titanium tungsten aluminum rubber cotton wool fleece hooded stealth power force speed one two ' +
    'small medium large junior legacy eagle star storm tiger hawk falcon bullet rocket razor blade ' +
    'universal compact portable folding electric automatic digital wireless backpack chest hip switch ' +
    'spey swing nymph dry wet streamer euro bone bonefish tarpon permit redfish snook striper pocket ' +
    'american hero champion victory summit monarch president core edge element icon link method mission ' +
    'rise run path crew drift flow grip lift hook reel rod line cast ultra xl xt sx dual triple double ' +
    'single beach pier dock bank shore flats jon v2 clear natural smoke crystal ghost camo olive brown ' +
    'laser prime target live real hot cold dead slim fat long short wide round square flat tail head ' +
    'trucker perch skagit spey scandi head holder rack stand ' +
    'body eye wing claw tooth fin swim walk jump dive sink float drop shot wacky ned texas carolina'
  ).split(' '),
);

/** Small words that stay small inside a title. */
const SMALL = new Set('a an and or of in on for with to from by at the w/ x'.split(' '));
const UNITS = /^(?:ft|in|inch|oz|lb|lbs|yd|yds|wt|mm|cm|pc|pcs|pk|ct|gr|qt|hp|ah|v|\d.*)$/i;

/** Where the name of the thing ends and the rest of the sentence begins. */
const TAIL =
  /^(?:\(|with$|w\/|for$|and$|&|\+|-$|–$|—$|in$|includes|including|needs|plus$|from$|lots?$|assortment|selection|collection|sets?$|kit$|dozen|bundle|bulk$|combo$)/i;

type Role = 'brand' | 'model' | 'word';
interface Token {
  text: string;
  role: Role;
}

/** A word of a title being suggested: capitalized unless it is a unit, a code or a small word. */
function tidy(word: string, shouting: boolean): string {
  if (/^(?:wf|dt)\d+[a-z]*$/i.test(word)) return word.toUpperCase();
  if (UNITS.test(word.replace(/[,.)]+$/, '')) || /\d/.test(word)) return word;
  if (SMALL.has(word.toLowerCase())) return word.toLowerCase();
  if (/^[a-z][a-z'’-]*[,.)]?$/.test(word)) return word.charAt(0).toUpperCase() + word.slice(1);
  if (shouting && /^[A-Z][A-Z'’-]{3,}[,.)]?$/.test(word))
    return word[0] + word.slice(1).toLowerCase();
  return word;
}

/**
 * The first few names that are not versions of one another: one Shad Rap, not six. A name sold in
 * sizes ("Sportsman 106", "Sportsman 120") is offered without one, which only the seller knows.
 */
function varied(models: GearModel[]): GearModel[] {
  const sizes = new Map<string, number>();
  for (const { name } of models) sizes.set(stemOf(name), (sizes.get(stemOf(name)) ?? 0) + 1);
  const picked: GearModel[] = [];
  for (const model of models) {
    if (picked.length === MAX_OPTIONS) break;
    const stem = stemOf(model.name);
    const name = stem.length > 3 && (sizes.get(stem) ?? 0) > 1 ? stem : model.name;
    if (!picked.some((p) => squash(name).includes(squash(p.name)))) {
      picked.push({ name, kinds: model.kinds });
    }
  }
  return picked;
}

interface Reading {
  tokens: Token[];
  brand: GearBrand | null;
  model: GearModel | null;
  /** A word was read as a different spelling of a brand or model. */
  corrected: boolean;
  /** Brands that could own the model named, when the title does not say which. */
  makers: { brand: GearBrand; model: GearModel }[];
}

/** "Flies" and "fly", "boxes" and "box" are one word. */
const singular = (word: string) =>
  word
    .replace(/ies$/, 'y')
    .replace(/(x|ch|sh)es$/, '$1')
    .replace(/([^s])s$/, '$1');
const sameWord = (a: string, b: string) => singular(squash(a)) === singular(squash(b));

const isOrdinary = (name: string) =>
  squash(name) !== '' && name.split(/\s+/).every((word) => ORDINARY_BRANDS.has(word.toLowerCase()));

/** Finds the brand and model in a title, however they are spelled. */
function read(words: string[], index: GearIndex, plain: Set<string>): Reading {
  const keys = words.map(squash);
  const known = (key: string) => index.words.has(key) || plain.has(key) || key.length < 3;

  // The brand: as written, else the nearest one to a word (or run of words) nobody uses.
  const written = findRun(keys, (run, start) => {
    const brand = index.brands.get(run);
    if (!brand || !isOrdinary(brand.name)) return brand ?? null;
    // "Star Seagis", but not "case of lures" or "with star drag".
    const next = keys[start + 1];
    return start === 0 && !(next && (FILLER.has(next) || SMALL.has(next))) ? brand : null;
  });
  // A name is only guessed at when nothing unfamiliar comes before it: in "Jenko Revolution", Jenko
  // is a maker we do not know, not a reason to name another one.
  const opens = (start: number) =>
    keys.slice(0, start).every((key) => plain.has(key) || key === '' || /^\d/.test(key));
  const slippedBrand = findRun(keys, (run, start, length) => {
    if (!opens(start)) return null;
    if (length > 3 || length <= (written?.length ?? 0)) return null;
    if (keys.slice(start, start + length).every(known)) return null;
    const near = nearest(run, index.brands);
    if (!near || !isOrdinary(near.name)) return near;
    // "Falcan Bucoo" is a Falcon; "falcan" on its own is anyone's guess.
    const rest = keys.filter((_, i) => i < start || i >= start + length).join('');
    const named = near.models.map((m) => squash(m.name));
    return named.some((name) => name.length >= 4 && rest.includes(name)) ? near : null;
  });
  const brand = slippedBrand ?? written;
  const inBrand = (i: number) => !!brand && i >= brand.start && i < brand.start + brand.length;

  // The model: one of the brand's, or, with no brand, one that few brands make.
  let model: { value: GearModel; start: number; length: number } | null = null;
  let modelExact = true;
  let makers: Reading['makers'] = [];
  if (brand) {
    const own = new Map<string, GearModel>();
    for (const m of brand.value.models) {
      const stem = stemOf(m.name);
      if (stem !== m.name && stem && !own.has(squash(stem))) {
        own.set(squash(stem), { name: stem, kinds: m.kinds });
      }
      own.set(squash(withDigits(m.name)), m);
    }
    for (const m of brand.value.models) own.set(squash(m.name), m);
    model = findRun(keys, (run) => own.get(run) ?? null, inBrand);
    // A longer name with a slip in it beats a shorter one without: "PRO Trout Texutred".
    const slipped = findRun(
      keys,
      (run, start, length) =>
        length <= (model?.length ?? 0) || keys.slice(start, start + length).every(known)
          ? null
          : nearest(run, own),
      inBrand,
    );
    if (slipped) {
      modelExact = false;
      model = slipped;
    }
  } else {
    // A word three makers use does not point to one of them.
    const common = (word: string) => (index.words.get(squash(word)) ?? 0) >= 3;
    const pick = (run: string, entries = index.models.get(run)) => {
      if (!entries || run.length < 4 || /^\d/.test(run)) return null;
      const named = entries[0].model.name;
      if (
        named
          .toLowerCase()
          .split(/[\s-]+/)
          .every((w) => PLAIN_MODELS.has(w) || plain.has(squash(w)) || common(w) || /^\d+$/.test(w))
      )
        return null;
      return entries.length <= 4 ? entries : null;
    };
    let found = findRun(keys, (run, start) => (opens(start) ? pick(run) : null));
    if (!found) {
      modelExact = false;
      found = findRun(keys, (run, start, length) =>
        !opens(start) ||
        length > 3 ||
        run.length < 6 ||
        keys.slice(start, start + length).every(known)
          ? null
          : pick(run, nearest(run, index.models) ?? undefined),
      );
    }
    if (found) {
      model = { ...found, value: found.value[0].model };
      makers = found.value.flatMap((m) => (m.brand ? [{ brand: m.brand, model: m.model }] : []));
    }
  }

  const tokens: Token[] = [];
  for (let i = 0; i < words.length; i++) {
    const comma = (length: number) => (/[,;]$/.test(words[i + length - 1]) ? ',' : '');
    if (brand && i === brand.start) {
      tokens.push({ text: brand.value.name + comma(brand.length), role: 'brand' });
      i += brand.length - 1;
    } else if (model && i === model.start) {
      tokens.push({ text: model.value.name + comma(model.length), role: 'model' });
      i += model.length - 1;
    } else tokens.push({ text: words[i], role: 'word' });
  }
  return {
    tokens,
    brand: brand?.value ?? null,
    model: model?.value ?? null,
    corrected: !!slippedBrand || (!!model && !modelExact),
    makers,
  };
}

/** What the thing is, from the details, the title's own words, or the model itself. */
function kindOf(
  recipe: Recipe,
  attributes: ListingAttributes,
  words: Set<string>,
  model: GearModel | null,
  otherKinds: Set<string>,
): string | null {
  const chosen = recipe.kind ? attributes[recipe.kind] : undefined;
  if (typeof chosen === 'string') {
    if (chosen in KIND_WORDS) return KIND_WORDS[chosen];
    if (/ or | and /.test(chosen)) return null;
    const name = chosen.replace(/(^|[\s-])[a-z]/g, (letter) => letter.toUpperCase());
    return recipe.noun ? `${name} ${recipe.noun}` : name;
  }
  if (!model) return null;
  const said = model.kinds.find((kind) =>
    kind
      .split(' ')
      .some((word) => words.has(squash(word)) && squash(word) !== squash(recipe.noun ?? '')),
  );
  if (said) return said;
  // The title says another kind ("Casting" for a rod we know as spinning): the seller is right.
  if ([...words].some((word) => otherKinds.has(word))) return null;
  if (model.kinds.length === 1) return model.kinds[0];
  // Sold as several kinds: say only what they share ("Rod").
  const last = new Set(model.kinds.map((kind) => kind.split(' ').pop()));
  return last.size === 1 ? ([...last][0] ?? null) : null;
}

/** Puts a title together: the seller's words, the names fixed, the missing details added. */
function build(
  reading: Reading,
  recipe: Recipe,
  category: string | null | undefined,
  attributes: ListingAttributes,
  original: string,
  otherKinds: Set<string>,
): string {
  const letters = original.replace(/[^A-Za-z]/g, '');
  const shouting = letters.length > 6 && letters === letters.toUpperCase();
  const words = new Set(original.split(/[\s-]+/).map(squash));
  const flat = squash(original);
  const nouns = new Set(recipe.nouns.split(' '));

  const tokens = reading.tokens
    .filter((token, i, all) => {
      const word = token.text.toLowerCase();
      if (word === 'for') return !/^sale/i.test(all[i + 1]?.text ?? '');
      return word !== 'sale' && word !== 'obo';
    })
    .map((token) =>
      token.role === 'word' ? { ...token, text: token.text.replace(/[!*~]+/g, '') } : token,
    )
    .filter((token) => token.text !== '' && !/^l@@k$/i.test(token.text));

  if (reading.brand && !tokens.some((token) => token.role === 'brand')) {
    const at = tokens.findIndex((token) => token.role === 'model');
    tokens.splice(Math.max(at, 0), 0, { text: reading.brand.name, role: 'brand' });
  }

  // The head is the name of the thing; "with spare spool" and "(4)" come after it.
  const named = tokens.reduce((last, token, i) => (token.role === 'word' ? last : i), -1);
  let end = tokens.findIndex((token, i) => i > named && TAIL.test(token.text));
  const comma = tokens.findIndex((token, i) => i >= named && token.text.endsWith(','));
  if (comma >= 0 && (end < 0 || comma < end)) end = comma + 1;
  if (end < 0) end = tokens.length;
  const head = tokens
    .slice(0, end)
    .map((token) =>
      token.role === 'word' ? { ...token, text: tidy(token.text, shouting) } : token,
    );
  // The rest is the seller's own sentence, left as it was written.
  const tail = tokens.slice(end).map((token) => (shouting ? tidy(token.text, true) : token.text));
  let ending = '';
  if (head.length && head[head.length - 1].text.endsWith(',')) {
    ending = ',';
    head[head.length - 1] = {
      ...head[head.length - 1],
      text: head[head.length - 1].text.slice(0, -1),
    };
  }

  const detail = (key: string) => {
    const field = getCategoryAttributes(category).find((f) => f.key === key);
    const text = field && formatAttributeValue(field, attributes[key]);
    return text && !flat.includes(squash(text)) ? text : null;
  };
  const before = recipe.before.map(detail).filter((text): text is string => !!text);
  const after = recipe.after.map(detail).filter((text): text is string => !!text);

  const kind = kindOf(recipe, attributes, words, reading.model, otherKinds);
  const parts = head.map((token) => token.text);
  let nounAt = parts.findIndex((text, i) => head[i].role === 'word' && nouns.has(squash(text)));
  if (kind) {
    const kindWords = kind.split(' ').filter((word) => !flat.includes(squash(word)));
    const noun = kind.split(' ').pop() ?? '';
    if (nounAt < 0 && ![...words].some((word) => nouns.has(word)) && kindWords.length) {
      nounAt = parts.length;
      parts.push(...kindWords);
      // "Stradic Spinning": the seller's half of the noun stays where it was.
      const half = kind.split(' ').find((word) => !kindWords.includes(word));
      const at = half
        ? head.findIndex((t) => t.role === 'word' && squash(t.text) === squash(half))
        : -1;
      if (at >= 0) nounAt = at;
    } else if (nounAt >= 0 && squash(parts[nounAt]) === squash(noun) && kindWords.length) {
      const same = kind.split(' ').length - kindWords.length === 1;
      if (same) parts.splice(nounAt, 0, ...kindWords);
    }
  }
  if (nounAt < 0) nounAt = parts.length;
  parts.splice(nounAt, 0, ...before);

  const base = [parts.join(' ') + ending, ...tail].join(' ');
  const extras = [...after];
  const withExtras = () =>
    extras.length ? `${base.replace(/,$/, '')}, ${extras.join(' ')}` : base;
  while (extras.length && withExtras().length > TITLE_MAX_LENGTH) extras.pop();
  return withExtras().replace(/\s+/g, ' ').trim();
}

/**
 * How to make a title easier to find, or `null` when it is fine as it is.
 *
 * It reads the title for a brand and a model (`config/gear-library`), forgiving spelling, and says
 * the first of these that applies:
 *
 * 1. a name is misspelled, half typed or missing its brand → "Did you mean?", with whole titles;
 * 2. the brand is there but not the model → the brand's best known models;
 * 3. the title only says what kind of thing it is → brands that make one;
 * 4. the name is right and the details filled in below are not in it → the title with them added;
 * 5. nothing in it says what the thing is → a hint, with an example.
 *
 * A title with words of its own that it does not know is left alone: a handmade rod or a small
 * maker is not a mistake. Length is not a rule either: "Sage X 590-4" is a good title.
 */
export function adviseTitle({
  title,
  category,
  attributes,
  library,
}: {
  title: string;
  category: string | null | undefined;
  attributes?: ListingAttributes | null;
  library: GearLibrary;
}): TitleAdvice | null {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;

  const index = indexGear(library);
  const recipe = RECIPES[category ?? ''] ?? RECIPES.other;
  const values = attributes ?? {};
  // Words that say only the kind of thing: filler, the category's nouns, a detail's options.
  const plain = new Set([...FILLER, ...recipe.nouns.split(' ')]);
  for (const field of getCategoryAttributes(category)) {
    if (field.kind !== 'select') continue;
    field.options.forEach((option) => option.split(/\s+/).forEach((w) => plain.add(squash(w))));
  }
  for (const word of 'tackle apparel clothes clothing electronics watercraft other line rod reel lure fly boat'.split(
    ' ',
  ))
    plain.add(word);
  const reading = read(words, index, plain);
  const make = (change: Partial<Reading> = {}) =>
    build({ ...reading, ...change }, recipe, category, values, title, index.kindWords);
  const offer = (
    heading: string,
    message: string | null,
    options: TitleOption[],
  ): TitleAdvice | null => {
    const seen = new Set([squash(title)]);
    const fresh = options.filter((option) => {
      const key = squash(option.title);
      if (seen.has(key) || option.title.length > TITLE_MAX_LENGTH) return false;
      seen.add(key);
      return true;
    });
    return fresh.length ? { heading, message, options: fresh.slice(0, MAX_OPTIONS) } : null;
  };
  const whole = (text: string): TitleOption => ({ label: text, title: text });

  // The title's own words.
  const own = reading.tokens.filter((token) => {
    const key = squash(token.text);
    return token.role === 'word' && key !== '' && !plain.has(key) && !UNITS.test(key);
  });

  // 1a. The last word is still being typed: finish the name it starts.
  const last = squash(words[words.length - 1]);
  const typing = !/\s$/.test(title) && last.length >= 2 && !plain.has(last);
  const lastIsWord = reading.tokens[reading.tokens.length - 1]?.role === 'word';
  if (typing && lastIsWord && /[a-z]/.test(last)) {
    const start = reading.tokens.slice(0, -1);
    if (reading.brand && !reading.model) {
      const finished = reading.brand.models.filter((m) => squash(m.name).startsWith(last));
      const advice = offer(
        'Did you mean?',
        null,
        finished.map((model) =>
          whole(make({ tokens: [...start, { text: model.name, role: 'model' }], model })),
        ),
      );
      if (advice) return advice;
    } else if (!reading.brand && !reading.model && last.length >= 3 && own.length === 1) {
      const finished = library.brands.filter((b) => squash(b.name).startsWith(last));
      const advice = offer(
        'Did you mean?',
        null,
        finished.map((brand) =>
          whole(make({ tokens: [...start, { text: brand.name, role: 'brand' }], brand })),
        ),
      );
      if (advice) return advice;
    }
  }

  // 1b. A model whose maker is not named.
  if (!reading.brand && reading.makers.length && category !== 'other') {
    return offer(
      'Did you mean?',
      'Buyers search by brand first.',
      reading.makers.map((maker) => whole(make(maker))),
    );
  }

  // 1c. A name spelled another way.
  if (reading.corrected) {
    const advice = offer('Did you mean?', null, [whole(make())]);
    if (advice) return advice;
  }

  // What the title and the details say the thing is, for choosing which names to offer.
  const chosen = recipe.kind ? values[recipe.kind] : undefined;
  const said = [...words, ...(typeof chosen === 'string' ? chosen.split(' ') : [])].map(squash);
  const bestFor = <T>(items: T[], kinds: (item: T) => string[]): T[] => {
    const scored = items.map((item) => {
      const hits = kinds(item).map(
        (kind) => kind.split(' ').filter((word) => said.some((w) => sameWord(w, word))).length,
      );
      const score = Math.max(...hits);
      return { item, score, count: hits.filter((hit) => hit === score).length };
    });
    const top = Math.max(...scored.map((entry) => entry.score));
    const best = scored.filter((entry) => entry.score === top);
    // Once the kind is narrowed ("fly rod"), who makes the most of them comes first.
    if (top > 1) best.sort((a, b) => b.count - a.count);
    return best.map((entry) => entry.item);
  };

  // 2. A brand with no model. A word of the seller's own may well be a model we do not know.
  if (reading.brand && !reading.model && own.length === 0) {
    const { brand } = reading;
    const fitting = bestFor(brand.models, (model) => model.kinds);
    const at = reading.tokens.findIndex((token) => token.role === 'brand') + 1;
    return offer(
      `Which ${brand.name} is it?`,
      'Buyers search for the model. Pick it, or type it if it is not here.',
      varied(fitting).map((model) => {
        const tokens = [...reading.tokens];
        tokens.splice(at, 0, { text: model.name, role: 'model' });
        return { label: model.name, title: make({ tokens, model }) };
      }),
    );
  }

  // 3. Only the kind of thing.
  if (!reading.brand && !reading.model && own.length === 0 && category && category !== 'other') {
    if (library.patterns.length) {
      const fitting = bestFor(library.patterns, (p) => p.kinds);
      return offer(
        'Which pattern is it?',
        `Buyers search by pattern. Pick one, or type it, like “${recipe.example}”.`,
        varied(fitting).map((model) => ({
          label: model.name,
          title: make({ tokens: [{ text: model.name, role: 'model' }, ...reading.tokens], model }),
        })),
      );
    }
    const fitting = bestFor(library.brands, (b) => b.models.flatMap((m) => m.kinds));
    // Only filler ("stuff"): the brand replaces it instead of standing beside it.
    const rest = said.some((word) => !FILLER.has(word) && plain.has(word)) ? reading.tokens : [];
    const [first] = fitting;
    const [model] = bestFor(first.models, (m) => m.kinds);
    const example = make({ tokens: [{ text: model.name, role: 'model' }], brand: first, model });
    return offer(
      'Which brand is it?',
      `Buyers search by brand and model, like “${example}”. No brand? Say its size, its color or who made it.`,
      fitting.slice(0, MAX_OPTIONS).map((brand) => ({
        label: brand.name,
        title: make({ tokens: [{ text: brand.name, role: 'brand' }, ...rest], brand }),
      })),
    );
  }

  // 4. A name we know, short of the details below it. A long title has said enough.
  if (reading.model) {
    const fuller = make();
    if (squash(fuller) !== squash(title) && words.length < 8) {
      return offer(
        'Want to add the details?',
        'What it is and its size help buyers tell it apart.',
        [whole(fuller)],
      );
    }
    return null;
  }

  // 5. Nothing says what it is.
  const says = words.some((word) => plain.has(squash(word)) && !FILLER.has(squash(word)));
  const recognized = own.some((token) => index.words.has(squash(token.text)));
  if (!reading.brand && !says && !recognized && words.length < 4) {
    return {
      heading: 'What is it?',
      message: `Say the brand, the model and what it is, like “${recipe.example}”.`,
      options: [],
    };
  }
  return null;
}
