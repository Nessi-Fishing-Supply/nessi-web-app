/**
 * How the token library is laid out on `/dev/components`. The NAMES are never listed here: the
 * page reads every custom property declared on `:root` from the live stylesheet, so a token added
 * to `src/styles/tokens.scss` appears on its own. This file only says which group a name belongs
 * to (first match wins, in this order) and how a row of that group is drawn.
 */

export type TokenDraw = 'color' | 'shadow' | 'bar' | 'radius' | 'text';

export interface TokenGroupDef {
  id: string;
  title: string;
  /** The tier in `tokens.scss`: 1 primitives, 2 semantic roles, 3 shared component sizes. */
  tier: 1 | 2 | 3;
  match: RegExp;
  draw: TokenDraw;
  /** Open when the page loads. The roles a component reads are; the raw ramps are one press away. */
  open?: boolean;
  note?: string;
}

export interface TokenGroup extends TokenGroupDef {
  names: string[];
}

export const TOKEN_GROUPS: TokenGroupDef[] = [
  // ── Tier 2: the roles components read ──────────────────────────
  {
    id: 'surfaces',
    title: 'Surfaces',
    tier: 2,
    match: /^--surface-/,
    draw: 'color',
    open: true,
    note: 'The page is Paper, cards and menus are white, wells are the sunken step, and the band is Oat.',
  },
  {
    id: 'grounds',
    title: 'Page Grounds and Bands',
    tier: 2,
    match: /^--(ground|band)-/,
    draw: 'color',
    open: true,
    note: 'Every ground and band the color study offers, by name. The site wears Paper with Oat.',
  },
  {
    id: 'text',
    title: 'Text and Icons',
    tier: 2,
    match: /^--(text|icon)-/,
    draw: 'color',
    open: true,
  },
  {
    id: 'borders',
    title: 'Borders, Hairlines and Rings',
    tier: 2,
    match: /^--(border-(?!width)|hairline|ring-|focus-ring)/,
    draw: 'color',
    open: true,
  },
  { id: 'fills', title: 'Fills', tier: 2, match: /^--fill-/, draw: 'color', open: true },
  {
    id: 'states',
    title: 'Interaction States and Tints',
    tier: 2,
    match: /^--(state|tint|link)-/,
    draw: 'color',
  },
  {
    id: 'films',
    title: 'Films, Scrims and Gradients',
    tier: 2,
    match: /^--(film|scrim|gradient|fade)/,
    draw: 'color',
  },
  { id: 'condition', title: 'Condition Tiers', tier: 3, match: /^--condition-/, draw: 'color' },
  {
    id: 'radius-roles',
    title: 'Radius Roles',
    tier: 2,
    match: /^--radius-[a-z]/,
    draw: 'radius',
    open: true,
    note: 'One family per kind of thing: cards and controls share a corner, buttons and chips are pills, a page panel is the large one.',
  },
  {
    id: 'layout',
    title: 'Page and Layout Measures',
    tier: 2,
    match: /^--(gutter|measure|width)-/,
    draw: 'text',
    open: true,
    note: 'Every route sits on one page width (--width-page-max).',
  },
  { id: 'z-roles', title: 'Stacking Order', tier: 2, match: /^--z-[a-z]/, draw: 'text' },
  { id: 'motion', title: 'Motion', tier: 2, match: /^--(motion|ease|transition)-/, draw: 'text' },

  // ── Tier 3: sizes several components agree on ──────────────────
  {
    id: 'sizes',
    title: 'Shared Component Sizes',
    tier: 3,
    match: /^--(size|height|min-touch|card-padding)/,
    draw: 'text',
  },

  // ── Tier 1: the ramps the roles are built from ─────────────────
  { id: 'palette', title: 'Color Ramps', tier: 1, match: /^--color-/, draw: 'color' },
  { id: 'spacing', title: 'Spacing Scale', tier: 1, match: /^--spacing-/, draw: 'bar' },
  {
    id: 'type',
    title: 'Type Scale',
    tier: 1,
    match: /^--(font|line-height|letter-spacing)-/,
    draw: 'text',
  },
  { id: 'radius-scale', title: 'Radius Scale', tier: 1, match: /^--radius-\d/, draw: 'radius' },
  { id: 'shadows', title: 'Shadows', tier: 1, match: /^--shadow-/, draw: 'shadow' },
  {
    id: 'scales',
    title: 'Border Widths, Opacity, Blur and Scale',
    tier: 1,
    match: /^--(border-width|opacity|blur|scale)-/,
    draw: 'text',
  },
  { id: 'dimensions', title: 'Dimension Ramp', tier: 1, match: /^--dimension-/, draw: 'text' },
  {
    id: 'time',
    title: 'Durations, Easings and the z Scale',
    tier: 1,
    match: /^--(duration|easing|z-\d)/,
    draw: 'text',
  },
];

/** Everything no group above claims: one component's own geometry, and the shell's insets. */
export const OTHER_GROUP: TokenGroupDef = {
  id: 'single-surface',
  title: 'Single-Surface Measures',
  tier: 3,
  match: /^--/,
  draw: 'text',
  note: 'One component each. They live in tokens.scss so that no stylesheet holds a literal.',
};

/** Sort token names into the groups above, keeping the order they were declared in. */
export function groupTokens(names: readonly string[]): TokenGroup[] {
  const groups: TokenGroup[] = [...TOKEN_GROUPS, OTHER_GROUP].map((def) => ({ ...def, names: [] }));
  for (const name of names) {
    groups.find((group) => group.match.test(name))?.names.push(name);
  }
  return groups.filter((group) => group.names.length > 0);
}

/** A value the browser can paint as a ground: a color, or a gradient. */
export function isPaintable(value: string, supportsColor: (value: string) => boolean): boolean {
  if (!value) return false;
  return /gradient\(/.test(value) || supportsColor(value);
}
