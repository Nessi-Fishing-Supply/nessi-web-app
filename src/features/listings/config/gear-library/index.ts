import type { ListingCategory } from '@/features/listings/types/listing';

/**
 * The gear Nessi knows by name: brands, their models and what each model is, one file per category.
 *
 * Each file is a block of text, one line per brand and kind, because that is what a person can read
 * and add to:
 *
 *     Brand | what it is | model, model, model
 *
 * - "What it is" is the noun a title ends with: "Spinning Reel".
 * - Models run from the best known to the least: the first ones are offered first.
 * - `-` as the brand means the name belongs to no brand (a fly pattern).
 * - A brand's other spellings go in `BRAND_ALIASES` below. Plain typos need nothing.
 *
 * It is only ever used to suggest a title. A model missing here costs a seller nothing.
 */

export interface GearModel {
  name: string;
  /** What it is, once per line it appears on: a rod sold as spinning and casting has two. */
  kinds: string[];
}

export interface GearBrand {
  name: string;
  aliases: string[];
  models: GearModel[];
}

export interface GearLibrary {
  brands: GearBrand[];
  /** Names that belong to no brand. */
  patterns: GearModel[];
}

/** Other ways people write a brand. Case, spaces and punctuation are ignored when matching. */
const BRAND_ALIASES: Record<string, string[]> = {
  'Abu Garcia': ['Abu'],
  Bates: ['Bates Fishing'],
  "B'n'M": ['BnM', 'B and M'],
  'Bass Pro Shops': ['Bass Pro', 'BPS'],
  Costa: ['Costa Del Mar'],
  'Elliott Rods': ['Elliott'],
  'Euro Tackle': ['Eurotackle'],
  'G. Loomis': ['Loomis', 'G Loomis'],
  Humminbird: ['Hummingbird', 'Humming Bird'],
  Jackson: ['Jackson Kayak'],
  'Lake Fork Tackle': ['Lake Fork', 'Lake Fork Trophy Lures'],
  Lamson: ['Waterworks Lamson', 'Waterworks'],
  'Live Target': ['LiveTarget'],
  'Minn Kota': ['Minnkota', 'Min Kota'],
  'Old Town': ['Oldtown'],
  'PK Lures': ['PK'],
  PowerPro: ['Power Pro'],
  'Scientific Anglers': ['SciAnglers', 'SA'],
  SpiderWire: ['Spider Wire'],
  'St. Croix': ['Saint Croix', 'St Croix'],
  'Temple Fork Outfitters': ['TFO', 'Temple Fork'],
  'Thomas and Thomas': ['T&T', 'Thomas & Thomas'],
  'Ugly Stik': ['Ugly Stick', 'Uglystik', 'Shakespeare Ugly Stik', 'Shakespeare Ugly Stick'],
  Wenonah: ['We-no-nah'],
  Winston: ['R.L. Winston', 'RL Winston'],
  Xtratuf: ['Extra Tuff', 'Xtra Tuf'],
  Yamamoto: ['Gary Yamamoto'],
  'Z-Man': ['Zman', 'Z Man'],
};

export function parseGear(text: string): GearLibrary {
  const brands = new Map<string, Map<string, GearModel>>();
  for (const line of text.split('\n')) {
    const [brand, kind, models] = line.split('|').map((part) => part.trim());
    if (!brand || !kind || !models) continue;
    const known = brands.get(brand) ?? new Map<string, GearModel>();
    brands.set(brand, known);
    for (const name of models.split(',').map((model) => model.trim())) {
      if (!name) continue;
      const key = name.toLowerCase();
      const model = known.get(key) ?? { name, kinds: [] };
      if (!model.kinds.includes(kind)) model.kinds.push(kind);
      known.set(key, model);
    }
  }
  const patterns = [...(brands.get('-')?.values() ?? [])];
  brands.delete('-');
  return {
    brands: [...brands].map(([name, models]) => ({
      name,
      aliases: BRAND_ALIASES[name] ?? [],
      models: [...models.values()],
    })),
    patterns,
  };
}

const FILES: Record<ListingCategory, () => Promise<string>> = {
  rods: () => import('./rods').then((m) => m.RODS),
  reels: () => import('./reels').then((m) => m.REELS),
  lures: () => import('./lures').then((m) => m.LURES),
  flies: () => import('./flies').then((m) => m.FLIES),
  tackle: () => import('./tackle').then((m) => m.TACKLE),
  line: () => import('./line').then((m) => m.LINE),
  apparel: () => import('./apparel').then((m) => m.APPAREL),
  electronics: () => import('./electronics').then((m) => m.ELECTRONICS),
  watercraft: () => import('./watercraft').then((m) => m.WATERCRAFT),
  other: () => import('./other').then((m) => m.OTHER),
};

const loaded = new Map<string, Promise<GearLibrary>>();

/** One category's gear, fetched the first time a seller in that category needs it. */
export function loadGear(category: string | null | undefined): Promise<GearLibrary> {
  const key = category && category in FILES ? (category as ListingCategory) : 'other';
  let library = loaded.get(key);
  if (!library) {
    library = FILES[key]().then(parseGear);
    // A failed download is not remembered: the next visit to the step tries again.
    library.catch(() => loaded.delete(key));
    loaded.set(key, library);
  }
  return library;
}
