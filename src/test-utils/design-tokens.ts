import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * The token library, read for the few tests that compute WCAG contrast from real token values.
 * Repo-relative: vitest's root is the directory holding vitest.config.mts.
 */
export const TOKENS_SCSS = readFileSync(
  path.resolve(process.cwd(), 'src/styles/tokens.scss'),
  'utf8',
);

/** `--name: var(--other);` aliases declared in tokens.scss, as { name: other }. */
const aliases = new Map(
  [...TOKENS_SCSS.matchAll(/^\s*--([\w-]+):\s*var\(--([\w-]+)\)\s*;/gm)].map((m) => [m[1], m[2]]),
);

/** Follow a token's alias chain to the primitive it finally names (`text-error` -> `color-error-700`). */
export function primitiveOf(name: string): string {
  let current = name;
  for (let i = 0; i < 10 && aliases.has(current); i++) current = aliases.get(current)!;
  return current;
}

/**
 * Rewrite every pure alias in a stylesheet (`--text-secondary`, `--radius-pill`) to the tier-1
 * primitive it resolves to, so a test written against palette steps and ramp steps keeps measuring
 * the real value after a component moves to the semantic tier.
 */
export function withPaletteColors(scss: string): string {
  return scss.replace(/var\(--([\w-]+)\)/g, (match, name: string) => {
    const primitive = primitiveOf(name);
    return primitive !== name ? `var(--${primitive})` : match;
  });
}
