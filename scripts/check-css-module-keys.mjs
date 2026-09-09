#!/usr/bin/env node
/**
 * Fails on `styles.someKey` where the imported CSS Module defines no such class.
 *
 * Why this exists. A CSS Module import is a plain object: a key it does not define returns
 * `undefined`, and `className={undefined}` renders no class at all. The element is not broken, it
 * is simply unstyled — it silently takes whatever globals.scss gives it. Nothing catches that:
 * not TypeScript (the import is typed as an index signature), not stylelint (the stylesheet is
 * valid), not the build, and not a test — `vitest.config.mts` sets no `css` option, so a CSS
 * Module import in a test is an identity proxy that invents a class name for ANY key, real or
 * misspelled. Asserting `styles.foo` in a test therefore proves nothing about this.
 *
 * Found on 2026-09-09: the member profile rendered `<h2 className={styles.sectionHeading}>` twice
 * against a stylesheet with no `.sectionHeading` rule. This program has now hit the same shape
 * three times — 60 dead custom properties, three form controls whose stylesheets were never
 * imported, and this. The rule matters more than the migration.
 *
 * Deliberately conservative: it only reads `import styles from './x.module.scss'` (a sibling,
 * default import) and only flags a static `styles.key` member access. Dynamic access
 * (`styles[foo]`) is invisible to it and always will be, which is the price of no false positives.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const ROOT = resolve(process.argv[2] ?? 'src');

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(p) && !p.includes('__tests__')) out.push(p);
  }
  return out;
}

/**
 * Class names a stylesheet defines.
 *
 * Handles nesting (`.a { .b {} }`), `&`-concatenation (`&Active` under `.chip` defines
 * `.chipActive`), `composes:` targets, and `:global(.x)`. It over-collects rather than
 * under-collects: a name this misses becomes a false positive, and a false positive in a build
 * gate is how a gate gets switched off.
 */
function definedClasses(css) {
  const names = new Set();
  for (const m of css.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)) names.add(m[1]);
  // `&Suffix` composes onto every enclosing class, so collect the suffixes joined to each name.
  const suffixes = [...css.matchAll(/&(-?[A-Za-z_][\w-]*)/g)].map((m) => m[1]);
  if (suffixes.length) {
    for (const base of [...names]) for (const s of suffixes) names.add(base + s);
  }
  return names;
}

/**
 * Comments are prose, and prose mentions class names — a note explaining why `styles.price` was
 * removed must not read as a use of it. A gate that trips on its own documentation is a gate
 * someone turns off.
 */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

const problems = [];
for (const file of walk(ROOT)) {
  const src = stripComments(readFileSync(file, 'utf8'));
  const imp = src.match(/import\s+(\w+)\s+from\s+'\.\/([\w.-]+\.module\.scss)'/);
  if (!imp) continue;
  const [, binding, sheet] = imp;
  let css;
  try {
    css = readFileSync(join(dirname(file), sheet), 'utf8');
  } catch {
    problems.push({ file, key: '(stylesheet missing)', sheet });
    continue;
  }
  const defined = definedClasses(css);
  const used = new Set(
    [...src.matchAll(new RegExp(`\\b${binding}\\.([A-Za-z_]\\w*)`, 'g'))].map((m) => m[1]),
  );
  for (const key of used) {
    if (!defined.has(key)) problems.push({ file, key, sheet });
  }
}

if (problems.length === 0) {
  console.log('css-module-keys: ok — every styles.* reference resolves to a real class');
  process.exit(0);
}

console.error(`css-module-keys: ${problems.length} reference(s) to a class that does not exist\n`);
for (const { file, key, sheet } of problems) {
  console.error(`  ${file.replace(`${process.cwd()}/`, '')}`);
  console.error(`    styles.${key}  →  ${sheet} defines no .${key}`);
}
console.error('\nThe element renders with NO class and takes browser or global defaults.');
console.error(
  'Either add the rule or delete the reference — do not leave it resolving to nothing.',
);
process.exit(1);
