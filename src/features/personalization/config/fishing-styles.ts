import type { ListingCategory } from '@/features/listings/types/listing';

/**
 * The ways people fish, as the "Just for You" picker offers them, and what each one matches in a
 * listing. This file is the whole definition: add a style here and the picker, the cookie
 * allowlist, the ranking and `profileToFacets` all pick it up.
 *
 * **The vocabulary is the sell flow's.** A style is defined first by listing attributes: keys and
 * values from `LISTING_ATTRIBUTES` (`listings/config/attributes.ts`), the schema the sell wizard
 * writes, the listing page formats and the browse filters read. Nothing here invents a value: a
 * test fails if a key or a value below is not in that schema, so the profile and the filters
 * cannot drift apart. `categories` are `listing_category` enum values.
 *
 * A listing belongs to a style when any of these is true (strongest first):
 *
 * - its category is one of `categories` (flies are fly fishing, whatever else the row says);
 * - one of its attributes carries a listed value (`reel_type: Baitcasting`), compared without case;
 * - **fallback** a keyword appears as a whole word or phrase in its title or model;
 * - its brand is one of `brands` (weaker: Penn makes more than offshore reels);
 * - **fallback** a keyword appears only in its description (weakest).
 *
 * The two keyword rules are a fallback for what the schema cannot say, and run only when the
 * listing carries none of the attribute keys the style names: sellers may skip every attribute,
 * "Other" has none, and some styles have no attribute at all for a kind of gear (nothing marks a
 * rod as a bass rod, or a fish finder as an ice flasher). Once a seller has filled in one of the
 * style's attributes, that value decides and keywords are not read.
 *
 * Keywords are matched on whole words after punctuation is flattened, so "ice" never matches
 * "price" and "click-pawl" is written "click pawl". A trailing "s" is tolerated.
 *
 * Ids are short and stable: they are what the cookie stores. Never rename one; retire it and the
 * cookie reader drops it on the next visit.
 */
export type FishingStyle = {
  id: string;
  label: string;
  /** The line under the label in the picker: what this style tends to shop for. */
  hint: string;
  categories?: readonly ListingCategory[];
  attributes?: Readonly<Record<string, readonly string[]>>;
  brands?: readonly string[];
  keywords: readonly string[];
};

export const FISHING_STYLES: readonly FishingStyle[] = [
  {
    id: 'bass',
    label: 'Bass',
    hint: 'Baitcasters, jerkbaits, jig rods',
    attributes: {
      reel_type: ['Baitcasting'],
      rod_type: ['Casting'],
      lure_type: [
        'Crankbait',
        'Jerkbait',
        'Topwater',
        'Soft plastic',
        'Jig',
        'Spinnerbait',
        'Swimbait',
        'Bladed jig',
      ],
      watercraft_type: ['Bass boat'],
      device_type: ['Forward-facing sonar'],
    },
    brands: ['Megabass', 'Strike King', 'G. Loomis', "Lew's", 'Zoom', 'Z-Man', 'Dobyns', 'Berkley'],
    keywords: [
      'bass',
      'largemouth',
      'smallmouth',
      'jerkbait',
      'crankbait',
      'swimbait',
      'spinnerbait',
      'chatterbait',
      'frog',
      'flipping',
      'jig and worm',
    ],
  },
  {
    id: 'fly',
    label: 'Fly Fishing',
    hint: 'Fly rods, reels, lines and flies',
    categories: ['flies'],
    attributes: {
      rod_type: ['Fly'],
      reel_type: ['Fly'],
      line_type: ['Fly line', 'Leader or tippet'],
    },
    brands: [
      'Orvis',
      'Sage',
      'Simms',
      'TFO',
      'Temple Fork Outfitters',
      'Lamson',
      'Redington',
      'Umpqua',
      'Scientific Anglers',
      'Airflo',
      'Rio',
      'Fishpond',
      'Winston',
      'Scott',
    ],
    keywords: [
      'fly rod',
      'fly reel',
      'fly line',
      'fly box',
      'fly fishing',
      'flies',
      'streamer',
      'nymph',
      'dry fly',
      'tippet',
      '4wt',
      '5wt',
      '6wt',
      '8wt',
      'spey',
      'skagit',
      'click pawl',
    ],
  },
  {
    id: 'trout',
    label: 'Trout Streams',
    hint: 'Light rods, spinners, waders, nets',
    attributes: {
      fly_type: ['Dry', 'Nymph', 'Emerger', 'Wet'],
      lure_type: ['Inline spinner'],
      apparel_type: ['Waders', 'Wading boots'],
      tackle_type: ['Landing net'],
      watercraft_type: ['Float tube', 'Drift boat'],
    },
    brands: ['Mepps', 'Panther Martin', 'Orvis', 'Fishpond', 'Simms'],
    keywords: ['trout', 'stream', 'creek', 'brookie', 'dry fly', 'nymph', 'wader', 'landing net'],
  },
  {
    id: 'walleye',
    label: 'Walleye',
    hint: 'Jigging rods, crankbaits, sonar',
    attributes: {
      lure_type: ['Jig', 'Crankbait', 'Spoon'],
      device_type: ['Fish finder', 'Forward-facing sonar'],
    },
    brands: ['Rapala', 'St. Croix', 'Fenwick', 'Northland', 'Humminbird', 'Lowrance'],
    keywords: ['walleye', 'jigging', 'bottom bouncer', 'spinner rig', 'crawler harness'],
  },
  {
    id: 'panfish',
    label: 'Panfish and Crappie',
    hint: 'Ultralights and small jigs',
    attributes: { power: ['Ultralight'], reel_type: ['Spincast'] },
    brands: ['Zebco', 'Shakespeare', 'Pflueger', 'Bobby Garland', 'Mr. Crappie'],
    keywords: ['panfish', 'crappie', 'bluegill', 'perch', 'sunfish', 'ultralight', 'bobber'],
  },
  {
    id: 'catfish',
    label: 'Catfish',
    hint: 'Stout rods, big reels, bait gear',
    attributes: { tackle_type: ['Hooks', 'Weights', 'Rod holder'], watercraft_type: ['Jon boat'] },
    brands: ['Zebco', 'Shakespeare', 'Abu Garcia', 'Team Catfish', 'Whisker Seeker'],
    keywords: [
      'catfish',
      'channel cat',
      'flathead',
      'blue cat',
      'circle hook',
      'cut bait',
      'bait bucket',
      'minnow trap',
      'ugly stik',
    ],
  },
  {
    id: 'musky',
    label: 'Musky and Pike',
    hint: 'Big baits and heavy rods',
    attributes: { power: ['Extra Heavy'], line_type: ['Wire'], lure_type: ['Swimbait', 'Spoon'] },
    brands: ['Musky Mania', 'Savage Gear', 'Suick'],
    keywords: ['musky', 'muskie', 'muskellunge', 'pike', 'bucktail', 'glide bait', 'wire leader'],
  },
  {
    id: 'salmon',
    label: 'Salmon and Steelhead',
    hint: 'Float rods, drift gear, spey',
    attributes: {
      watercraft_type: ['Drift boat'],
      fly_type: ['Streamer'],
      lure_type: ['Spoon', 'Inline spinner'],
    },
    brands: ['Okuma', 'Lamiglas', 'Airflo'],
    keywords: [
      'salmon',
      'steelhead',
      'coho',
      'chinook',
      'float rod',
      'centerpin',
      'spey',
      'skagit',
      'intruder',
    ],
  },
  {
    id: 'inshore',
    label: 'Inshore Saltwater',
    hint: 'Flats, surf and backwater gear',
    attributes: { rod_type: ['Surf'], fly_type: ['Saltwater'], lure_type: ['Topwater'] },
    brands: ['Penn', 'Free Fly', 'Daiwa', 'Star Rods', 'Costa', 'Huk', 'AFTCO'],
    keywords: [
      'inshore',
      'saltwater',
      'redfish',
      'snook',
      'tarpon',
      'striper',
      'flats',
      'surf',
      'cast net',
      'sun hoodie',
      'upf',
    ],
  },
  {
    id: 'offshore',
    label: 'Offshore',
    hint: 'Trolling sets, two-speeds, marine gear',
    attributes: {
      reel_type: ['Conventional', 'Trolling'],
      rod_type: ['Trolling'],
      device_type: ['Chartplotter combo', 'Marine radio'],
    },
    brands: ['Penn', 'Accurate', 'Avet', 'Furuno'],
    keywords: [
      'offshore',
      'big game',
      'bluewater',
      'tuna',
      'marlin',
      'mahi',
      'wahoo',
      'trolling',
      'two speed',
      'marine gps',
    ],
  },
  {
    id: 'ice',
    label: 'Ice Fishing',
    hint: 'Flashers, short rods, tip-ups',
    attributes: { rod_type: ['Ice'] },
    brands: ['Vexilar', 'Clam', 'Frabill', 'Eskimo', 'MarCum', 'StrikeMaster'],
    keywords: ['ice', 'ice fishing', 'flasher', 'tip up', 'auger', 'shanty'],
  },
  {
    id: 'kayak',
    label: 'Kayak Fishing',
    hint: 'Kayaks, float tubes, compact gear',
    attributes: {
      watercraft_type: ['Kayak', 'Canoe', 'Float tube', 'Inflatable'],
      propulsion: ['Pedal drive'],
    },
    brands: ['Old Town', 'Hobie', 'Jackson', 'Bonafide', 'Vibe', 'NuCanoe', 'Outcast'],
    keywords: ['kayak', 'canoe', 'float tube', 'pedal drive', 'sit on top', 'pdl'],
  },
];

const STYLE_BY_ID = new Map(FISHING_STYLES.map((style) => [style.id, style]));

export function getFishingStyle(id: string): FishingStyle | undefined {
  return STYLE_BY_ID.get(id);
}

/**
 * A member's onboarding answers (`members.primary_species` / `primary_technique`) mapped onto
 * style ids, so the picker can open prefilled for someone who already told us once. Values with no
 * honest counterpart here (carp, spinning, casting, "other") are left out rather than guessed.
 */
export const ONBOARDING_TO_STYLE: Readonly<Record<string, string>> = {
  bass: 'bass',
  trout: 'trout',
  walleye: 'walleye',
  muskie: 'musky',
  pike: 'musky',
  panfish: 'panfish',
  catfish: 'catfish',
  saltwater: 'inshore',
  surf: 'inshore',
  fly: 'fly',
  ice: 'ice',
};
