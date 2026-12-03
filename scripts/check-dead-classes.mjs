#!/usr/bin/env node
/**
 * The inverse of check-css-module-keys.mjs: fails on a class a CSS Module defines that none of its
 * importers can reach. A rule nobody renders is not harmless — it is the next person's false lead,
 * and the style architecture audit (2026-12-03, C4) found 23 of them.
 *
 * A class counts as reachable when an importer reads it as `styles.name`, `styles['name']`, a
 * template prefix (`styles[\`size${…}\`]` reaches every `.size*`), or mentions the bare name as a
 * string literal anywhere (a variant map, a `data-` value). A module whose importer indexes it with
 * a dynamic expression (`styles[variant]`) is REPORTED, not failed: the reach of a dynamic key is
 * not knowable statically, and a gate that guesses is a gate that gets switched off.
 *
 * Modules listed in stylelint/design-system-baseline.json `files` are skipped until their wave
 * migrates them (docs/audits/2026-12-03-style-refactor-handoff.md).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';

const ROOT = resolve('src');
const baseline = new Set(
  JSON.parse(readFileSync(resolve('stylelint/design-system-baseline.json'), 'utf8')).files ?? [],
);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const stripCss = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
const stripTs = (src) => src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

/** Classes a module defines, minus anything inside :global(). */
function definedClasses(css) {
  const body = stripCss(css)
    .replace(/:global\([^)]*\)/g, ' ')
    .replace(/url\([^)]*\)/g, ' ')
    // declarations' values can hold `.5` or `0.5em`; only selectors define classes
    .replace(/:[^;{}]*;/g, ';');
  const names = new Set();
  for (const m of body.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)) names.add(m[1]);
  const suffixes = [...body.matchAll(/&(-?[A-Za-z_][\w-]*)/g)].map((m) => m[1]);
  for (const base of [...names]) for (const s of suffixes) names.add(base + s);
  return names;
}

const files = walk(ROOT);
const sources = files.filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'));
const modules = files.filter((f) => f.endsWith('.module.scss'));

const importersOf = new Map(modules.map((m) => [m, []]));
for (const file of sources) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/import\s+(\w+)\s+from\s+'([^']+\.module\.scss)'/g)) {
    const target = m[2].startsWith('@/') ? join(ROOT, m[2].slice(2)) : resolve(dirname(file), m[2]);
    if (importersOf.has(target)) importersOf.get(target).push({ file, binding: m[1], src });
  }
}

const failures = [];
const reported = [];
for (const mod of modules) {
  const rel = relative(process.cwd(), mod);
  if (baseline.has(rel)) continue;
  const importers = importersOf.get(mod);
  if (!importers.length) continue; // orphan modules are a different problem
  const defined = definedClasses(readFileSync(mod, 'utf8'));
  const used = new Set();
  const prefixes = [];
  let dynamic = false;
  for (const { binding, src: raw } of importers) {
    const src = stripTs(raw);
    for (const m of src.matchAll(new RegExp(`\\b${binding}\\.([A-Za-z_]\\w*)`, 'g')))
      used.add(m[1]);
    for (const m of src.matchAll(new RegExp(`\\b${binding}\\[\\s*(['"])([\\w-]+)\\1\\s*\\]`, 'g')))
      used.add(m[2]);
    for (const m of src.matchAll(new RegExp(`\\b${binding}\\[\\s*\`([\\w-]*)\\$\\{`, 'g')))
      prefixes.push(m[1]);
    if (new RegExp(`\\b${binding}\\[\\s*[A-Za-z_(]`).test(src)) dynamic = true;
    for (const m of src.matchAll(/['"`]([A-Za-z_][\w-]*)['"`]/g)) used.add(m[1]);
  }
  const dead = [...defined].filter(
    (name) => !used.has(name) && !prefixes.some((p) => p && name.startsWith(p)),
  );
  if (!dead.length) continue;
  (dynamic ? reported : failures).push({ rel, dead });
}

for (const { rel, dead } of reported) {
  console.log(
    `dead-classes: (report only, dynamic lookup) ${rel}: ${dead.map((d) => `.${d}`).join(' ')}`,
  );
}
if (!failures.length) {
  console.log(
    'dead-classes: ok — every class in a migrated module is reachable from its importers',
  );
  process.exit(0);
}
console.error(`dead-classes: ${failures.length} module(s) define classes nothing renders\n`);
for (const { rel, dead } of failures)
  console.error(`  ${rel}: ${dead.map((d) => `.${d}`).join(' ')}`);
console.error(
  '\nDelete the rule, or render the class. A selector nothing matches is a false lead.',
);
process.exit(1);
