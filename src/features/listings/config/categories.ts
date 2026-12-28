import type { ListingCategory } from '@/features/listings/types/listing';

export type CategoryConfig = {
  slug: ListingCategory;
  label: string;
  /**
   * Written for search engines and used only by `generateMetadata`. It reads like the meta
   * description it is — keyword-forward, "top brands at great prices" — which is the right voice
   * for a result snippet and the wrong one for the page itself.
   */
  description: string;
  /**
   * Written for the reader, and the only one of the two that appears on the page. The voice guide's
   * test is whether a 52-year-old muskie collector reads it and thinks "these people get it", which
   * no amount of "shop our selection" ever passes.
   */
  tagline: string;
  enumValue: ListingCategory;
  /**
   * A photograph in `public/categories/`, when the category has one. Six of the ten do — the same
   * six the front door promotes. The rest get a typographic header instead of a stock photo that
   * says nothing; a wrong picture is worse than none.
   */
  image?: string;
  /**
   * Where the photograph is anchored when its frame is not its shape: a CSS `object-position`.
   * The sources are squares and the category header shows them 4:3 from md, which trims an eighth
   * off the top and off the bottom. Set it when the subject sits in a trimmed band (a reel on the
   * bottom edge, a hook hanging low); leave it out when the subject is in the middle.
   */
  imagePosition?: string;
};

const CATEGORY_MAP: Record<ListingCategory, CategoryConfig> = {
  rods: {
    slug: 'rods',
    label: 'Rods',
    description:
      'Buy and sell fishing rods — spinning, casting, fly, and ice rods from top brands at great prices.',
    tagline: "Spinning, casting, fly and ice. One angler's spare is another's favorite.",
    image: '/categories/rods.jpg',
    imagePosition: 'center bottom',
    enumValue: 'rods',
  },
  reels: {
    slug: 'reels',
    label: 'Reels',
    description:
      'Shop used and new fishing reels — spinning, baitcasting, fly, and conventional reels from trusted sellers.',
    tagline: 'Drags that still run smooth, sold by people who know what smooth means.',
    image: '/categories/reels.jpg',
    enumValue: 'reels',
  },
  lures: {
    slug: 'lures',
    label: 'Lures',
    description:
      'Find fishing lures for every technique — crankbaits, soft plastics, jigs, swimbaits, and more.',
    tagline: 'Cranks, plastics, jigs and swimbaits — most of them already fished.',
    image: '/categories/lures.jpg',
    imagePosition: 'center 85%',
    enumValue: 'lures',
  },
  flies: {
    slug: 'flies',
    label: 'Flies',
    description:
      'Discover hand-tied and commercial flies for fly fishing — dry flies, nymphs, streamers, and saltwater patterns.',
    tagline:
      'Hand-tied and shop-bought. Dries, nymphs, streamers, and saltwater patterns your local shop never stocks.',
    image: '/categories/flies.jpg',
    enumValue: 'flies',
  },
  tackle: {
    slug: 'tackle',
    label: 'Tackle',
    description:
      'Browse fishing tackle — hooks, weights, swivels, terminal tackle, and tackle boxes from fellow anglers.',
    tagline: 'Hooks, weights, swivels, and the boxes to keep them straight in.',
    image: '/categories/tackle.jpg',
    enumValue: 'tackle',
  },
  line: {
    slug: 'line',
    label: 'Line',
    description:
      'Shop fishing line — monofilament, fluorocarbon, braid, and fly line for fresh and saltwater fishing.',
    tagline: 'Mono, fluoro, braid and fly line. Bought by the spool, used by the yard.',
    enumValue: 'line',
    image: '/categories/line.jpg',
  },
  apparel: {
    slug: 'apparel',
    label: 'Apparel',
    description:
      'Find fishing apparel — sun shirts, waders, wading boots, hats, and performance gear for every angler.',
    tagline: 'Sun shirts, waders, boots and hats, sized by people who fished in them.',
    image: '/categories/apparel.jpg',
    enumValue: 'apparel',
  },
  electronics: {
    slug: 'electronics',
    label: 'Electronics',
    description:
      'Buy and sell fishing electronics — fish finders, depth finders, GPS units, and trolling motors.',
    tagline: 'Finders, GPS and trolling motors, usually off a boat that just got upgraded.',
    enumValue: 'electronics',
    image: '/categories/electronics.jpg',
  },
  watercraft: {
    slug: 'watercraft',
    label: 'Watercraft',
    description:
      'Shop fishing watercraft — kayaks, canoes, float tubes, jon boats, and inflatable fishing vessels.',
    tagline: 'Kayaks, canoes, float tubes and jon boats. Big to ship, worth the drive.',
    enumValue: 'watercraft',
    image: '/categories/watercraft.jpg',
    imagePosition: 'center bottom',
  },
  other: {
    slug: 'other',
    label: 'Other',
    description:
      'Browse miscellaneous fishing gear — accessories, tools, nets, coolers, and anything that does not fit another category.',
    tagline: "Nets, tools, coolers, and the gear that doesn't fit anywhere else.",
    enumValue: 'other',
    image: '/categories/other.jpg',
  },
};

export const VALID_CATEGORY_SLUGS = new Set<ListingCategory>(
  Object.keys(CATEGORY_MAP) as ListingCategory[],
);

export function getCategoryBySlug(slug: string): CategoryConfig | undefined {
  return CATEGORY_MAP[slug as ListingCategory];
}

export { CATEGORY_MAP };
