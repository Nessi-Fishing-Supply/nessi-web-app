#!/usr/bin/env node
/**
 * First-load JavaScript budget (audit 2026-12-03, "Performance budget and guardrails" #5).
 *
 * Reads the production build's own record of what each route loads before it is interactive
 * (`.next/diagnostics/route-bundle-stats.json`, written by `next build`), gzips each listed chunk
 * the way it travels, and compares against the committed baseline in `scripts/perf-budget.json`:
 *   - `sharedKb`: the JavaScript every app route loads (React, the router, the shell);
 *   - `routes`: each key route's whole first-load JavaScript (shared + its own).
 * It fails when any of them grows past its recorded number by more than `toleranceKb`.
 *
 *   pnpm build && pnpm perf:budget           check against the baseline (CI)
 *   pnpm perf:budget --print                 print the current numbers; never fails
 *   pnpm perf:budget --print --json          the same, as JSON
 *   pnpm perf:budget --update                write the current numbers into the baseline
 *
 * A baseline entry of `null` has not been recorded yet: it is reported and skipped, never failed.
 * Lower a number when code is split out (`--update` after the build that split it); never raise
 * one to make a change pass without saying why in the commit.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const STATS = path.join(ROOT, '.next/diagnostics/route-bundle-stats.json');
const BASELINE = path.join(ROOT, 'scripts/perf-budget.json');
const args = new Set(process.argv.slice(2));

const gzCache = new Map();
function gzipKb(chunk) {
  if (!gzCache.has(chunk)) {
    const file = path.join(ROOT, chunk);
    const bytes = existsSync(file) ? gzipSync(readFileSync(file)).length : 0;
    gzCache.set(chunk, bytes);
  }
  return gzCache.get(chunk) / 1024;
}

const round = (kb) => Number(kb.toFixed(1));

/** Shared and per-route first-load KB gz for the routes the baseline names. */
export function measure(stats, routeNames) {
  const byRoute = new Map(stats.map((row) => [row.route, row.firstLoadChunkPaths ?? []]));
  // Shared: chunks every app route loads (ignoring internal routes such as /_not-found).
  const appRoutes = stats.filter((row) => !row.route.startsWith('/_'));
  let shared = new Set(appRoutes[0]?.firstLoadChunkPaths ?? []);
  for (const row of appRoutes) {
    const chunks = new Set(row.firstLoadChunkPaths ?? []);
    shared = new Set([...shared].filter((chunk) => chunks.has(chunk)));
  }
  const sharedKb = round([...shared].reduce((sum, chunk) => sum + gzipKb(chunk), 0));
  const routes = {};
  for (const route of routeNames) {
    const chunks = byRoute.get(route);
    routes[route] = chunks ? round(chunks.reduce((sum, chunk) => sum + gzipKb(chunk), 0)) : null;
  }
  return { sharedKb, routes };
}

/** Every regression against the baseline, as messages; `null` baselines are skipped. */
export function regressions(current, baseline) {
  const tolerance = baseline.toleranceKb ?? 0;
  const out = [];
  if (baseline.sharedKb != null && current.sharedKb > baseline.sharedKb + tolerance) {
    out.push(`shared JS ${current.sharedKb} KB gz > baseline ${baseline.sharedKb} KB`);
  }
  for (const [route, limit] of Object.entries(baseline.routes)) {
    const kb = current.routes[route];
    if (kb == null) {
      out.push(`${route}: not in the build output (renamed? update scripts/perf-budget.json)`);
    } else if (limit != null && kb > limit + tolerance) {
      out.push(`${route}: ${kb} KB gz > baseline ${limit} KB`);
    }
  }
  return out;
}

function main() {
  if (!existsSync(STATS)) {
    console.error(
      `perf-budget: ${path.relative(ROOT, STATS)} not found. Run \`pnpm build\` first.`,
    );
    process.exit(2);
  }
  const stats = JSON.parse(readFileSync(STATS, 'utf8'));
  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const current = measure(stats, Object.keys(baseline.routes));

  if (args.has('--update')) {
    writeFileSync(
      BASELINE,
      `${JSON.stringify({ ...baseline, sharedKb: current.sharedKb, routes: current.routes }, null, 2)}\n`,
    );
    console.log(`perf-budget: wrote the current numbers to ${path.relative(ROOT, BASELINE)}`);
    return;
  }

  if (args.has('--json')) {
    console.log(JSON.stringify(current, null, 2));
  } else {
    const fmt = (kb, base) =>
      `${String(kb ?? '—').padStart(6)} KB gz  (baseline ${base ?? 'TODO'})`;
    console.log(`  ${'shared'.padEnd(26)} ${fmt(current.sharedKb, baseline.sharedKb)}`);
    for (const [route, kb] of Object.entries(current.routes)) {
      const base = baseline.routes[route];
      const over = base != null && kb != null && kb > base + (baseline.toleranceKb ?? 0);
      console.log(`${over ? '✗' : ' '} ${route.padEnd(26)} ${fmt(kb, base)}`);
    }
  }
  if (args.has('--print')) return;

  const pending = [
    baseline.sharedKb == null ? 'shared' : null,
    ...Object.entries(baseline.routes)
      .filter(([, kb]) => kb == null)
      .map(([route]) => route),
  ].filter(Boolean);
  if (pending.length > 0) {
    console.warn(`\nperf-budget: no baseline yet for ${pending.join(', ')} (run --update).`);
  }
  const failures = regressions(current, baseline);
  if (failures.length > 0) {
    console.error(`\nperf-budget: ${failures.length} over budget\n  ${failures.join('\n  ')}`);
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
