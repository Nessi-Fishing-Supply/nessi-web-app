// Shell smoke test — the navigation shell at four widths across four routes.
//
// Rescued on 2026-09-05 from `.superpowers/sdd/2026-09-02-redesign-sp1-navigation-shell/`, which is
// gitignored (`.gitignore:36`). SP1's own ledger said step 8 should commit this and wire it into the
// ui-tester agent; that never happened, so the regression test for the worst bug SP1 shipped has
// been unrunnable by anyone else since.
//
// Run with a dev server up:  pnpm dev  &&  pnpm smoke:shell
//
// It asserts no horizontal overflow (scrollWidth <= clientWidth) and that the bottom bar actually
// intersects the visual viewport. Count raw <header> tags at your peril: a section-scoped header is
// not a banner, which is how an earlier version failed /sell for a defect that did not exist.

/**
 * Shell layout smoke — the three checks no unit test in this repo can make, because
 * happy-dom has no layout engine and vitest never renders a real viewport.
 *
 * 1. Horizontal overflow. On mobile a document wider than the viewport makes the browser
 *    widen the LAYOUT viewport, and position:fixed anchors to that, not to the visual
 *    viewport — so any overflow drags the whole fixed shell off-screen. This is exactly
 *    how the bottom pill disappeared (layout viewport 1560x3376 at a 390x844 visual one).
 * 2. The bottom pill actually intersects the VISUAL viewport. Checking innerHeight is not
 *    enough: innerHeight is the layout viewport, which is the very thing that inflates.
 * 3. Landmark counts — exactly one banner, one main, and one exposed primary nav per
 *    viewport. Below lg the pill is the primary nav; at lg it is the TopBar row. These come
 *    from the COMPUTED accessibility tree, never from tag names — see landmarks() below.
 *
 * Usage: node shell-smoke.mjs [baseUrl]
 */
import { chromium } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const ROUTES = ['/', '/search', '/sell', '/cart'];
const SIZES = [
  { w: 320, h: 568, name: 'xs 320', mobile: true },
  { w: 390, h: 844, name: 'iPhone 390', mobile: true },
  { w: 768, h: 1024, name: 'md 768', mobile: true },
  { w: 1440, h: 900, name: 'desktop 1440', mobile: false },
];

const probe = () => {
  const de = document.documentElement;
  const vv = window.visualViewport;
  const bar = document.querySelector('[data-shell-bottom-bar]');
  const visible = (el) => {
    if (!el) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || el.hasAttribute('hidden'))
      return false;
    const r = el.getBoundingClientRect();
    return (
      r.width > 0 &&
      r.height > 0 &&
      r.bottom > vv.offsetTop &&
      r.top < vv.offsetTop + vv.height &&
      r.right > vv.offsetLeft &&
      r.left < vv.offsetLeft + vv.width
    );
  };
  // How the active nav item is distinguished. No vitest test can see this — CSS modules are
  // proxied and happy-dom has no layout — so a real browser is the only place to check it.
  // The design has moved three times (inset shadow, capsule underline, filled pill) and each
  // shape failed on its own geometry, so this asserts the PROPERTY that must hold rather than
  // any particular treatment: the active item is measurably distinct from its siblings, and
  // both states stay legible on the bar.
  const nav = [...document.querySelectorAll('[data-smoke-nav]')].find(
    (n) => n.getAttribute('data-smoke-nav') === 'Primary',
  );
  const activeItem = nav && nav.querySelector('[aria-current="page"]');
  let activeMarker = null;
  if (activeItem) {
    const bar = document.querySelector('[data-smoke-banner]');
    const lum = (c) => {
      const [r, g, b] = (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const ratio = (a, b) => {
      const l1 = lum(a),
        l2 = lum(b);
      return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
    };
    const barBg = bar ? getComputedStyle(bar).backgroundColor : 'rgb(0,0,0)';
    // Flatten an item's text against the bar, honouring the opacity it is drawn at.
    const effective = (el) => {
      const cs = getComputedStyle(el);
      const a = parseFloat(cs.opacity);
      const [fr, fg, fb] = (cs.color.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      const [br, bg2, bb] = (barBg.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      return `rgb(${fr * a + br * (1 - a)}, ${fg * a + bg2 * (1 - a)}, ${fb * a + bb * (1 - a)})`;
    };
    const sibling = [...nav.querySelectorAll('a, button')].find(
      (e) => e !== activeItem && e.textContent.trim() && !/Sell/.test(e.textContent),
    );
    const labelWeight = (el) => {
      const l = el && el.querySelector('span');
      return l ? getComputedStyle(l).fontWeight : null;
    };
    const aCs = getComputedStyle(activeItem);
    const sCs = sibling ? getComputedStyle(sibling) : null;
    activeMarker = {
      activeContrast: ratio(effective(activeItem), barBg),
      siblingContrast: sibling ? ratio(effective(sibling), barBg) : null,
      // At least one non-colour difference must exist (weight, or a fill).
      weightDiffers: sCs ? labelWeight(activeItem) !== labelWeight(sibling) : false,
      opacityDiffers: sCs ? aCs.opacity !== sCs.opacity : false,
      fillDiffers: sCs ? aCs.backgroundColor !== sCs.backgroundColor : false,
      insetShadow: aCs.boxShadow.includes('inset'),
    };
  }

  // Exactly one Sell affordance may be visible at a time. Both call the same onSell, and
  // moving the TopBar's Sell out of PrimaryNav (display:none below lg) into the always-visible
  // action cluster silently put two on a phone at once — an 82x44 pill in the bar and the
  // 48x48 FAB in the pill below it. Nothing failed; it just looked wrong to a human.
  const sellControls = [...document.querySelectorAll('button, a')]
    .filter(
      (e) => /sell/i.test(e.textContent || '') || /sell/i.test(e.getAttribute('aria-label') || ''),
    )
    .filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none';
    })
    // Classify by where it actually lives. A Sell CTA in the PAGE BODY is legitimate content
    // (/search and /sell both carry one) — this guard is only about the shell duplicating
    // itself, so page-level controls are recorded and excluded from the count.
    .map((e) => {
      if (document.querySelector('[data-smoke-banner]')?.contains(e)) return 'topbar';
      if (e.closest('[data-shell-bottom-bar]')) return 'bottombar';
      return 'page';
    });

  return {
    sellControls,
    activeMarker,
    overflowPx: de.scrollWidth - de.clientWidth,
    layoutViewport: `${window.innerWidth}x${window.innerHeight}`,
    visualViewport: `${Math.round(vv.width)}x${Math.round(vv.height)}`,
    pillVisible: visible(bar),
    pillPresent: !!bar,
  };
};

// Landmarks are counted from the COMPUTED ACCESSIBILITY TREE, never from tag names.
// HTML-AAM scopes <header>: one whose nearest sectioning ancestor is article, aside, main,
// nav or section is a generic, NOT a banner. /sell has exactly that shape — the fee
// calculator's <header> inside its <section> inside <main> — and a raw
// querySelectorAll('header, [role="banner"]') reported it as a second banner at all four
// viewports for a page the browser exposes with exactly one. That was a bug in this script,
// not in the page. Playwright's role engine runs Chromium's own role and accessible-name
// computation, and drops what the tree hides (display:none, visibility:hidden, aria-hidden) —
// which is the same "is this landmark exposed?" question the nav filter used to approximate
// with a getComputedStyle(el).display test that could not see a hidden ANCESTOR.
// Unnamed navs are still tracked separately: they are landmarks, but a screen-reader user
// gets a bare "navigation" with nothing to distinguish it. The legacy Navbar is one.
// Side effect, relied on by probe(): the banner and every exposed nav are stamped with a data
// attribute, so the in-page checks find them by computed role rather than by tag or attribute.
const landmarks = async (page) => {
  const banner = page.getByRole('banner');
  const banners = await banner.count();
  if (banners) await banner.first().evaluate((el) => el.setAttribute('data-smoke-banner', ''));
  const allNavs = [];
  let unnamedNavs = 0;
  for (const el of await page.getByRole('navigation').all()) {
    // The first line of an aria snapshot is `- navigation "Name":`, where Name is the
    // accessible name as the browser computes it — which an aria-labelledby attribute
    // VALUE (an id, not a name) is not.
    const match = (await el.ariaSnapshot()).split('\n')[0].match(/"((?:[^"\\]|\\.)*)"/);
    const label = match ? match[1] : '';
    await el.evaluate((n, l) => n.setAttribute('data-smoke-nav', l), label);
    if (label) allNavs.push(label);
    else unnamedNavs++;
  }
  return {
    banners,
    mains: await page.getByRole('main').count(),
    primaryNavs: allNavs.filter((l) => l === 'Primary').length,
    allNavs,
    unnamedNavs,
  };
};

const browser = await chromium.launch();
let failures = 0;
const rows = [];

for (const size of SIZES) {
  const ctx = await browser.newContext({
    viewport: { width: size.w, height: size.h },
    isMobile: size.mobile,
    hasTouch: size.mobile,
    deviceScaleFactor: size.mobile ? 3 : 1,
  });
  const page = await ctx.newPage();
  for (const route of ROUTES) {
    let r;
    try {
      await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(1800);
      r = { ...(await landmarks(page)), ...(await page.evaluate(probe)) };
    } catch (e) {
      rows.push({ where: `${size.name} ${route}`, error: String(e).slice(0, 80) });
      failures++;
      continue;
    }
    const problems = [];
    if (r.overflowPx > 0) problems.push(`horizontal overflow ${r.overflowPx}px`);
    if (r.banners !== 1) problems.push(`${r.banners} banners`);
    if (r.mains !== 1) problems.push(`${r.mains} mains`);
    if (r.primaryNavs !== 1) {
      problems.push(
        `${r.primaryNavs} exposed "Primary" navs` +
          (r.unnamedNavs
            ? ` (+${r.unnamedNavs} unnamed nav landmark${r.unnamedNavs > 1 ? 's' : ''})`
            : ''),
      );
    } else if (r.unnamedNavs) {
      problems.push(
        `${r.unnamedNavs} UNNAMED nav landmark${r.unnamedNavs > 1 ? 's' : ''} alongside Primary`,
      );
    }
    // The pill is mobile-only by design: required below lg, forbidden at lg and up.
    if (size.w < 1024 && r.pillPresent && !r.pillVisible)
      problems.push('bottom pill not in visual viewport');
    if (size.w >= 1024 && r.pillVisible)
      problems.push('bottom pill visible at lg (should be the TopBar row)');
    // Only meaningful where PrimaryNav is exposed, i.e. at lg and up.
    if (size.w >= 1024 && r.activeMarker) {
      const m = r.activeMarker;
      if (m.insetShadow) problems.push('active marker is an inset box-shadow (clipped by radius)');
      if (m.activeContrast < 4.5)
        problems.push(`active label ${m.activeContrast}:1 on the bar (needs 4.5:1)`);
      if (m.siblingContrast !== null && m.siblingContrast < 4.5)
        problems.push(`resting label ${m.siblingContrast}:1 on the bar (needs 4.5:1)`);
      // WCAG 1.4.1: state must not rest on colour alone.
      if (!m.weightDiffers && !m.fillDiffers)
        problems.push('active state has no non-colour cue (no weight or fill difference)');
      if (!m.opacityDiffers && !m.fillDiffers)
        problems.push('active item is not visually distinct from its siblings');
    }
    const shellSell = (r.sellControls || []).filter((w) => w !== 'page');
    if (shellSell.length !== 1) {
      problems.push(
        `${shellSell.length} visible Sell controls in the shell [${shellSell}] — expected exactly 1`,
      );
    }
    if (problems.length) failures++;
    rows.push({ where: `${size.name} ${route}`, ok: !problems.length, problems, ...r });
  }
  await ctx.close();
}
await browser.close();

for (const row of rows) {
  const mark = row.error ? 'ERR ' : row.ok ? 'PASS' : 'FAIL';
  console.log(
    `${mark}  ${row.where.padEnd(22)} ${row.error ?? (row.ok ? `overflow ${row.overflowPx}px · navs [${row.allNavs}]` : row.problems.join('; '))}`,
  );
}
console.log(`\n${rows.length - failures}/${rows.length} passed`);
process.exit(failures ? 1 : 0);
