#!/usr/bin/env node
/**
 * The SCSS size budget (style architecture audit, D5.6). Two ratchets, both failing:
 *
 * 1. Total CODE lines of `src/**\/*.scss`, the `/dev/components` showcase excluded, may not grow
 *    past the figure recorded when the refactor finished plus a 2% margin. A code line is a
 *    non-blank line that is not only a comment. Growth past the margin means a new surface brought
 *    its own CSS instead of composing tokens, mixins and shared components: reuse first, and if
 *    the growth is real, raise RECORDED_TOTAL in the same change and say why in its message.
 * 2. No single module may exceed MAX_MODULE code lines, except the ones listed in OVER_LIMIT at
 *    their recorded size, which may shrink but never grow (ratchet them down as they are split).
 *
 * Run by `pnpm lint:styles`.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * Recorded 2026-12-03 at the end of the style refactor (Wave 7): 19,070. 31,706 total lines
 * before it.
 *
 * Set to 20,761 on 2026-12-28 (from 19,070) on the test branch `test/home-wide-1800` only, and it is a
 * decision for whoever merges that branch, not a settled figure: the growth (about 1,700 lines,
 * 9%) is new surfaces (the "Just for you" picker and map, the shops directory and the storefront
 * sections, the price slider, the product-specs redesign, per-route loading skeletons, the Home
 * recomposition and its line art) and the wide page measure. None of it was offset by a pass to
 * fold repeats back into mixins, which is the work this budget exists to force.
 */
const RECORDED_TOTAL = 20761;
const MARGIN = 0.02;
const MAX_MODULE = 400;

/** Modules already over MAX_MODULE when the budget was recorded, at their size then. */
const OVER_LIMIT = {};

const EXCLUDED = 'src/app/(frontend)/dev/components/';
const TOKENS = 'src/styles/tokens.scss';

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.scss')) out.push(p);
  }
  return out;
}

/** Non-blank lines that are not wholly a comment (`//`, or inside a block comment). */
export function codeLines(source) {
  let count = 0;
  let inBlock = false;
  for (const raw of source.split('\n')) {
    let line = raw.trim();
    if (inBlock) {
      const end = line.indexOf('*/');
      if (end === -1) continue;
      inBlock = false;
      line = line.slice(end + 2).trim();
    }
    if (line.startsWith('/*')) {
      const end = line.indexOf('*/');
      if (end === -1) {
        inBlock = true;
        continue;
      }
      line = line.slice(end + 2).trim();
    }
    if (line === '' || line.startsWith('//')) continue;
    count += 1;
  }
  return count;
}

const files = walk(resolve('src'))
  .map((file) => relative(process.cwd(), file))
  .filter((file) => !file.startsWith(EXCLUDED));

let total = 0;
const failures = [];
for (const file of files) {
  const lines = codeLines(readFileSync(file, 'utf8'));
  total += lines;
  // The token library is the one stylesheet that grows by design; it counts toward the total only.
  if (file === TOKENS) continue;
  const cap = OVER_LIMIT[file] ?? MAX_MODULE;
  if (lines > cap) failures.push(`  ${file}: ${lines} code lines (limit ${cap})`);
}

const ceiling = Math.floor(RECORDED_TOTAL * (1 + MARGIN));
if (total > ceiling) {
  failures.unshift(
    `  total: ${total} code lines across ${files.length} stylesheets (recorded ${RECORDED_TOTAL}, ` +
      `ceiling ${ceiling} with the ${MARGIN * 100}% margin)`,
  );
}

if (failures.length) {
  console.error('scss-budget: over budget\n');
  for (const line of failures) console.error(line);
  console.error(
    '\nCompose tokens, mixins and shared components instead of adding CSS. If the growth is ' +
      'real, raise the recorded figure in scripts/scss-budget.mjs and say why.',
  );
  process.exit(1);
}

console.log(
  `scss-budget: ok — ${total} code lines in ${files.length} stylesheets ` +
    `(recorded ${RECORDED_TOTAL}, ceiling ${ceiling}); no module over ${MAX_MODULE}`,
);
