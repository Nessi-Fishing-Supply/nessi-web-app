import type { Database } from '@/types/database';

type ListingCondition = Database['public']['Enums']['listing_condition'];

export type ConditionTier = {
  value: ListingCondition;
  label: string;
  /**
   * The form every card and badge shows. One vocabulary, not two: it used to be "NWT" on grid
   * cards and "NEW WITH TAGS" on shop cards, with "PARTS" for poor. `label` stays the long form
   * for filters, forms and accessible names.
   */
  shortLabel: string;
  description: string;
};

/**
 * Tier order is best -> worst and is load-bearing: `getRecommendationsServer` slices this array
 * to find adjacent conditions, and `ConditionBadge` reads it as a ramp.
 *
 * The per-tier colors used to live here as hex pairs. They now live in
 * `components/condition-badge/condition-badge.module.scss` as variant classes, because every one
 * of them is a design token and token names written in SCSS are validated by stylelint at build
 * time — the same names as TypeScript strings were not checked by anything.
 */
export const CONDITION_TIERS: ConditionTier[] = [
  {
    value: 'new_with_tags',
    label: 'New with Tags',
    shortLabel: 'New with Tags',
    description: 'Brand new, never used. Original tags, packaging, and warranty intact.',
  },
  {
    value: 'new_without_tags',
    label: 'New without Tags',
    shortLabel: 'New, No Tags',
    description: 'Brand new and unused, but original tags or packaging have been removed.',
  },
  {
    value: 'like_new',
    label: 'Like New',
    shortLabel: 'Like New',
    description:
      'Used once or twice with no visible wear. Looks and performs like it just came out of the box.',
  },
  {
    value: 'good',
    label: 'Good',
    shortLabel: 'Good',
    description: 'Regular use with normal wear. Fully functional with minor cosmetic signs of use.',
  },
  {
    value: 'fair',
    label: 'Fair',
    shortLabel: 'Fair',
    description:
      'Noticeable wear and cosmetic imperfections. Works but may need minor maintenance.',
  },
  {
    value: 'poor',
    label: 'Poor / For Parts',
    shortLabel: 'For Parts',
    description:
      'Heavy wear, damage, or missing parts. Best suited for parts, repair, or a project.',
  },
];

export const CATEGORY_PHOTO_GUIDANCE: Record<string, string> = {
  rods: 'Show the full rod, then close-ups of: cork/EVA grip condition, guide wraps and inserts, rod tip, and any marks on the blank.',
  reels:
    'Show the reel from both sides, then close-ups of: drag knob, bail/levelwind, spool edge, and body/foot condition.',
  lures:
    'Show all sides of the lure. For hard baits: highlight hook points, split rings, paint chips, and eye condition. For soft plastics: show individual bait condition, any tears, and tail integrity.',
  flies:
    'Show a top-down shot on a light background, then a profile view. Highlight: hackle condition, hook point, and any material loss.',
  _default:
    'Show the item from multiple angles. Include close-ups of any wear, damage, or notable features mentioned in your condition rating.',
};
