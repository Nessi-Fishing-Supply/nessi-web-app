#!/usr/bin/env node
/**
 * Fails when a tier-2 (semantic) or tier-3 (shared component) token in src/styles/tokens.scss has
 * no reader anywhere under src/. Tier-1 primitives are exempt: a ramp keeps its unused steps so
 * the scale stays a scale.
 *
 * A token counts as read when any stylesheet or TS/TSX file under src/ contains `var(--name` or
 * the string `'--name'` (a custom property set from TSX), including another token in tokens.scss
 * that is itself read — so `--border-default`, read only through `--hairline`, is alive while
 * `--hairline` is.
 *
 * Tokens added ahead of the feature waves that will adopt them are listed in
 * stylelint/design-system-baseline.json under `pendingTokens`: they may be unread. A pending token
 * that IS read fails too, with an instruction to drop it from the list, so the list only shrinks.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve('src');
const TOKENS = join(ROOT, 'styles/tokens.scss');
const BASELINE = resolve('stylelint/design-system-baseline.json');

const tokensSource = readFileSync(TOKENS, 'utf8');
const pending = new Set(JSON.parse(readFileSync(BASELINE, 'utf8')).pendingTokens ?? []);

// Tier of each definition, from the banners in tokens.scss.
const tierOf = new Map();
let tier = 0;
for (const line of tokensSource.split('\n')) {
  const banner = line.match(/\/\/\/ TIER (\d)/);
  if (banner) tier = Number(banner[1]);
  const def = line.match(/^\s*(--[\w-]+)\s*:/);
  if (def && !tierOf.has(def[1])) tierOf.set(def[1], tier);
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(scss|css|tsx?|mjs)$/.test(p)) out.push(p);
  }
  return out;
}

// Readers outside tokens.scss, and token-to-token reads inside it.
const outside = new Set();
for (const file of walk(ROOT)) {
  if (file === TOKENS) continue;
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/var\(\s*(--[\w-]+)/g)) outside.add(m[1]);
  for (const m of text.matchAll(/['"`](--[\w-]+)['"`]/g)) outside.add(m[1]);
  // Template-built names: `var(--size-avatar-${size})` reads every token with that prefix.
  for (const m of text.matchAll(/var\(\s*(--[\w-]+-)\$\{/g)) {
    for (const name of tierOf.keys()) if (name.startsWith(m[1])) outside.add(name);
  }
}
const inside = new Map(); // token -> tokens its value reads
let current = null;
for (const line of tokensSource.split('\n')) {
  const def = line.match(/^\s*(--[\w-]+)\s*:/);
  if (def) current = def[1];
  if (!current) continue;
  const value = def ? line.slice(line.indexOf(':') + 1) : line;
  for (const m of value.matchAll(/var\(\s*(--[\w-]+)/g)) {
    if (!inside.has(current)) inside.set(current, new Set());
    inside.get(current).add(m[1]);
  }
  if (/;\s*(\/\/.*)?$/.test(line)) current = null;
}

// Propagate liveness from outside readers through token-to-token reads.
const alive = new Set(outside);
const queue = [...outside];
while (queue.length) {
  const name = queue.pop();
  for (const read of inside.get(name) ?? []) {
    if (!alive.has(read)) {
      alive.add(read);
      queue.push(read);
    }
  }
}

const unused = [];
const stale = [];
for (const [name, t] of tierOf) {
  if (t < 2) continue;
  if (pending.has(name)) {
    if (alive.has(name)) stale.push(name);
    continue;
  }
  if (!alive.has(name)) unused.push({ name, tier: t });
}
for (const name of pending) if (!tierOf.has(name)) stale.push(`${name} (no longer defined)`);

if (!unused.length && !stale.length) {
  console.log(
    `unused-tokens: ok — every tier-2/3 token is read (${pending.size} pending adoption by later waves)`,
  );
  process.exit(0);
}
if (unused.length) {
  console.error(`unused-tokens: ${unused.length} tier-2/3 token(s) nothing reads\n`);
  for (const { name, tier: t } of unused) console.error(`  ${name}  (tier ${t})`);
  console.error('\nDelete the token, or use it. A role nothing plays is not a design decision.\n');
}
if (stale.length) {
  console.error(`unused-tokens: ${stale.length} pendingTokens entr(ies) to remove\n`);
  for (const name of stale) console.error(`  ${name}`);
  console.error(
    '\nThese are now read (or gone). Delete them from pendingTokens in ' +
      'stylelint/design-system-baseline.json.',
  );
}
process.exit(1);
