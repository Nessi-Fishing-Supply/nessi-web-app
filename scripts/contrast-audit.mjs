// Contrast audit — measures REAL painted pixels in a browser, not computed styles.
//
// Rescued on 2026-09-05 from `.superpowers/sdd/2026-09-04-redesign-phase0-component-layer/`,
// which is gitignored (`.gitignore:36`). It was the highest-leverage check Phase 0 had and no
// other developer could run it. Method and known limits: docs/design/v1/components/contrast-audit.md
//
// Run with a dev server up:  pnpm dev  &&  pnpm audit:contrast
//
// KNOWN LIMITATION, do not trust a green run blindly: it resolves a background by walking
// ancestors for the first opaque `background-color`, so it is blind to gradients, photographs and
// positioned scrim siblings. A solid color written as `linear-gradient(x, x)` reads as absent.

/**
 * Rendered contrast audit — WCAG 1.4.3, measured in a real browser.
 *
 * Why this exists as a browser tool rather than a unit test: contrast is a property of the
 * COMPOSITE of a text color and whatever is actually painted behind it. That composite only
 * exists after the cascade resolves, after custom properties resolve, and after layout puts
 * the element on top of a particular ancestor. jsdom and happy-dom have no layout engine and
 * do not resolve var(), so no test in this repo can see it. Stylelint cannot either: a color
 * pair is only wrong in combination, and the two halves usually live in different files.
 *
 * It walks every element that owns a direct text node, resolves the first opaque background
 * up its ancestor chain, and applies the real WCAG thresholds: 3:1 for large text
 * (>= 24px, or >= 18.66px when bold), 4.5:1 for everything else.
 *
 * Usage: node contrast-audit.mjs [baseUrl]
 * Exit code 1 if any route fails, so it can gate CI.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * `--tokens`: a static check of the semantic text tokens against every sand surface, read straight
 * from `src/styles/variables/colors.scss`. No browser and no server needed. It covers the pairs the
 * 2026-12-02 accessibility audit measured (A-S6): secondary text, accent text and placeholders on
 * the page, raised, overlay and sunken grounds, plus the sold row's dimmed composite.
 */
if (process.argv.includes('--tokens')) {
  const scss = readFileSync(
    fileURLToPath(new URL('../src/styles/variables/colors.scss', import.meta.url)),
    'utf8',
  );
  const declared = Object.fromEntries(
    [...scss.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]),
  );
  const resolve = (name, depth = 0) => {
    const value = declared[name];
    if (!value || depth > 5) throw new Error(`Cannot resolve --${name}`);
    const alias = value.match(/^var\(--([\w-]+)\)$/);
    return alias ? resolve(alias[1], depth + 1) : value;
  };
  const rgb = (hex) => {
    const raw = hex.replace('#', '');
    const full = raw.length === 3 ? [...raw].map((c) => c + c).join('') : raw;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  };
  const lum = (c) => {
    const s = c.map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
  };
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const over = (ink, ground, alpha) => ink.map((v, i) => alpha * v + (1 - alpha) * ground[i]);

  const GROUNDS = [
    'surface-page',
    'surface-raised',
    'surface-overlay',
    'surface-sunken',
    'color-white',
  ];
  const INKS = ['text-primary', 'text-secondary', 'text-accent'];
  const rows = [];
  for (const ink of INKS) {
    for (const ground of GROUNDS) {
      rows.push({
        pair: `--${ink} on --${ground}`,
        r: ratio(rgb(resolve(ink)), rgb(resolve(ground))),
        need: 4.5,
      });
    }
  }
  // The sold Listings row: primary text at the row's 0.7 opacity, on the page and raised grounds.
  for (const ground of ['surface-page', 'surface-raised']) {
    const g = rgb(resolve(ground));
    rows.push({
      pair: `--text-primary @ 0.7 (sold row) on --${ground}`,
      r: ratio(over(rgb(resolve('text-primary')), g, 0.7), g),
      need: 4.5,
    });
  }
  // For the record: the raw steps the semantic tokens replaced. Reported, never gating.
  const reference = ['color-neutral-600', 'color-accent-700'].flatMap((ink) =>
    GROUNDS.map((ground) => ({
      pair: `--${ink} on --${ground} (replaced; reference only)`,
      r: ratio(rgb(resolve(ink)), rgb(resolve(ground))),
      need: null,
    })),
  );

  let failed = 0;
  for (const row of [...rows, ...reference]) {
    const pass = row.need === null ? null : row.r >= row.need;
    if (pass === false) failed += 1;
    const tag = pass === null ? '  ref ' : pass ? '  PASS' : '  FAIL';
    console.log(`${tag}  ${row.r.toFixed(2).padStart(5)}:1  ${row.pair}`);
  }
  console.log(`\n${failed === 0 ? 'PASS' : 'FAIL'} — ${failed} token pair(s) under 4.5:1`);
  process.exit(failed === 0 ? 0 : 1);
}

const { chromium } = await import('playwright');

const BASE =
  process.argv.find((arg, i) => i >= 2 && !arg.startsWith('--')) ?? 'http://localhost:3000';

// Routes that render without a session or seeded data. The last four carry the text the
// 2026-12-02 accessibility audit measured failing on sand (Home eyebrows, Terms/Privacy meta lines
// and notice label, the 404 kicker); sign-up's password rules and sold Listings rows need a dialog
// or a session and are covered by `--tokens`.
const ROUTES = [
  '/',
  '/search',
  '/sell',
  '/cart',
  '/dev/components',
  '/this-route-does-not-exist',
  '/terms',
  '/privacy',
];

const SIZES = [
  { w: 390, h: 844, name: 'mobile 390' },
  { w: 1440, h: 900, name: 'desktop 1440' },
];

const probe = () => {
  const luminance = ([r, g, b]) => {
    const s = [r, g, b].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
  };
  const parse = (c) => {
    const m = c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
    return m ? { rgb: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] } : null;
  };
  const ratio = (fg, bg) => {
    const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
    return (hi + 0.05) / (lo + 0.05);
  };

  /**
   * First ancestor painting an effectively opaque background.
   *
   * Returns `derived: false` when NO ancestor painted anything and we fell through to the page
   * background. That case is genuinely uncertain and must not be reported as a hard failure: an
   * element can sit on a gradient, a background-image, a canvas, or a positioned sibling painted
   * beneath it, and none of those are an ancestor background-color. It is also what happens when a
   * component is rendered outside its real container, which is exactly how the showcase frames the
   * TopBar -- its nav labels are correctly white on green in the app, and only look like white on
   * sand when the mock frame omits the green ground.
   */
  const backgroundOf = (el) => {
    let node = el;
    while (node && node !== document.documentElement) {
      const bg = parse(getComputedStyle(node).backgroundColor);
      if (bg && bg.a > 0.5) return { rgb: bg.rgb, derived: true };
      node = node.parentElement;
    }
    const root = parse(getComputedStyle(document.documentElement).backgroundColor);
    return { rgb: root && root.a > 0.5 ? root.rgb : [255, 255, 255], derived: false };
  };

  const failures = [];
  const seen = new Set();

  for (const el of document.querySelectorAll('*')) {
    const text = [...el.childNodes]
      .filter((n) => n.nodeType === 3 && n.textContent.trim())
      .map((n) => n.textContent.trim())
      .join(' ');
    if (!text) continue;

    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;

    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) continue;

    const fg = parse(cs.color);
    if (!fg || fg.a < 0.5) continue;

    const px = parseFloat(cs.fontSize);
    const isLarge = px >= 24 || (Number(cs.fontWeight) >= 700 && px >= 18.66);
    const required = isLarge ? 3 : 4.5;
    const bg = backgroundOf(el);
    const measured = ratio(fg.rgb, bg.rgb);
    if (measured >= required) continue;

    // One row per distinct (color, size, component) rather than per element, so a list of
    // 40 identical rows reports as one finding.
    const cls = String(el.className || '').split('-module-scss')[0] || '(no class)';
    const key = `${cs.color}|${px}|${cls}`;
    if (seen.has(key)) continue;
    seen.add(key);

    failures.push({
      component: cls,
      sample: text.slice(0, 40),
      color: cs.color,
      background: `rgb(${bg.rgb.join(', ')})`,
      confident: bg.derived,
      px,
      weight: cs.fontWeight,
      measured: Number(measured.toFixed(2)),
      required,
    });
  }
  return failures.sort((a, b) => a.measured - b.measured);
};

const browser = await chromium.launch();
let total = 0;

for (const size of SIZES) {
  const context = await browser.newContext({ viewport: { width: size.w, height: size.h } });
  const page = await context.newPage();

  for (const route of ROUTES) {
    try {
      await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 20000 });
    } catch {
      await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 20000 });
    }
    const all = await page.evaluate(probe);
    const failures = all.filter((f) => f.confident);
    const unresolved = all.filter((f) => !f.confident);
    total += failures.length;

    const label = `${route}  @ ${size.name}`;
    const note = unresolved.length
      ? `  (+${unresolved.length} skipped: no ancestor painted a background, so the real ground is unknown)`
      : '';
    if (!failures.length) {
      console.log(`  PASS  ${label}${note}`);
      continue;
    }
    console.log(`\n  FAIL  ${label} — ${failures.length} contrast failure(s)${note}`);
    for (const f of failures) {
      console.log(
        `        ${String(f.measured).padStart(5)}:1 (needs ${f.required})  ${f.px}px/${f.weight}` +
          `  ${f.color} on ${f.background}\n` +
          `              ${f.component}  "${f.sample}"`,
      );
    }
  }
  await context.close();
}

await browser.close();
console.log(
  `\n${total === 0 ? 'PASS' : 'FAIL'} — ${total} contrast failure(s) across ${ROUTES.length} routes x ${SIZES.length} widths`,
);
process.exit(total === 0 ? 0 : 1);
