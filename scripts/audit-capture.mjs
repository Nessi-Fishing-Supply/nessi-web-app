// Audit capture — every customer-facing surface, screenshotted at fixed widths.
//
// Written for the customer UI/UX audit of 2026-11-30
// (docs/superpowers/specs/2026-11-30-customer-ui-ux-audit-design.md). It asserts nothing: it
// gathers evidence. Rerun it after fixes for before-and-after shots.
//
// Run with a dev server and local Supabase up:
//   pnpm audit:capture <sparse|dense> [baseUrl]
//
// Output (git-ignored):
//   audit-captures/<state>/<width>/<surface>--fold.png   what you see on landing
//   audit-captures/<state>/<width>/<surface>--full.png   the whole page
//   audit-captures/<state>/manifest.json                 status, console errors, failed requests
//
// Three things it does on purpose, each because the naive version lies:
// 1. A fresh browser context per surface, so a guest cart left in localStorage by one page can
//    never make the "empty cart" shot of another wrong.
// 2. It scrolls to the bottom before the full-page shot. next/image lazy-loads below the fold, so
//    an unscrolled full-page screenshot shows empty photo wells no person scrolling ever sees.
// 3. It hides the Next.js dev indicator, which is not part of the product, and records (rather
//    than screenshots around) any dev error overlay.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const STATE = process.argv[2];
const BASE = process.argv[3] ?? 'http://localhost:3001';

if (STATE !== 'sparse' && STATE !== 'dense') {
  console.error('Usage: pnpm audit:capture <sparse|dense> [baseUrl]');
  process.exit(2);
}

const OUT = path.join(process.cwd(), 'audit-captures', STATE);
const SOLD_LISTING_ID = 'a0000008-0000-4000-8000-000000000008';
const TABLET_SURFACES = new Set(['home', 'search', 'listing-active']);
const SIZES = [
  { width: 390, height: 844, mobile: true },
  { width: 768, height: 1024, mobile: true, only: TABLET_SURFACES },
  { width: 1440, height: 900, mobile: false },
];

const firstActiveListingId = async () => {
  const res = await fetch(`${BASE}/api/listings/search`);
  if (!res.ok) throw new Error(`GET /api/listings/search returned ${res.status}`);
  const body = await res.json();
  const id = body.listings?.[0]?.id;
  if (!id) throw new Error('No active listing to capture — is the local database seeded?');
  return id;
};

const surfaces = (activeId) => [
  { key: 'home', path: '/' },
  { key: 'search', path: '/search' },
  { key: 'search-query', path: '/search?q=reel' },
  { key: 'search-no-results', path: '/search?q=zzzzqqq' },
  { key: 'category', path: '/category/reels' },
  { key: 'category-thin', path: '/category/watercraft' },
  { key: 'listing-active', path: `/listing/${activeId}` },
  { key: 'listing-sold', path: `/listing/${SOLD_LISTING_ID}` },
  { key: 'cart-empty', path: '/cart' },
  { key: 'cart-filled', path: '/cart', addToCartFrom: `/listing/${activeId}` },
  { key: 'shop', path: '/shop/osprey-tackle' },
  { key: 'member', path: '/member/mara-vance' },
  { key: 'about', path: '/about' },
  { key: 'terms', path: '/terms' },
  { key: 'privacy', path: '/privacy' },
  { key: 'not-found', path: '/this-page-does-not-exist' },
];

// The dev indicator lives in a shadow root, so page CSS cannot reach inside it: hide the host.
// The overlay probe below reads the portal before this is applied.
const HIDE_DEV_CHROME = 'nextjs-portal { display: none !important; }';

const settle = async (page) => {
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
};

const scrollThrough = async (page) => {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
};

const captureOne = async (browser, surface, size) => {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: size.mobile ? 2 : 1,
    isMobile: size.mobile && size.width < 768,
    hasTouch: size.mobile,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const failedRequests = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 400));
  });
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${String(err).slice(0, 400)}`));
  page.on('requestfailed', (req) =>
    failedRequests.push(`FAILED ${req.method()} ${req.url()} ${req.failure()?.errorText ?? ''}`),
  );
  page.on('response', (res) => {
    const url = res.url();
    // The page's own status is recorded separately; this is for the requests a page makes.
    if (res.status() >= 400 && url !== `${BASE}${surface.path}`) {
      failedRequests.push(`${res.status()} ${res.request().method()} ${url}`);
    }
  });

  if (surface.addToCartFrom) {
    await page.goto(`${BASE}${surface.addToCartFrom}`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    const button = page.getByRole('button', { name: /add to cart/i }).first();
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await page.waitForTimeout(800);
  }

  const response = await page.goto(`${BASE}${surface.path}`, { waitUntil: 'domcontentloaded' });
  await settle(page);

  const probe = await page.evaluate(() => {
    const de = document.documentElement;
    const portal = document.querySelector('nextjs-portal');
    const overlay = portal?.shadowRoot?.querySelector('[data-nextjs-dialog], [role="dialog"]');
    return { overflowX: de.scrollWidth > de.clientWidth, devOverlay: Boolean(overlay) };
  });
  await page.addStyleTag({ content: HIDE_DEV_CHROME }).catch(() => {});

  const dir = path.join(OUT, String(size.width));
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${surface.key}--fold.png`) });
  await scrollThrough(page);
  await settle(page);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(dir, `${surface.key}--full.png`), fullPage: true });

  await context.close();
  return {
    surface: surface.key,
    url: surface.path,
    width: size.width,
    status: response?.status() ?? null,
    consoleErrors,
    failedRequests,
    ...probe,
  };
};

const main = async () => {
  const activeId = await firstActiveListingId();
  const browser = await chromium.launch();
  const manifest = [];
  for (const surface of surfaces(activeId)) {
    for (const size of SIZES) {
      if (size.only && !size.only.has(surface.key)) continue;
      const row = await captureOne(browser, surface, size);
      manifest.push(row);
      const flags = [
        row.consoleErrors.length && `${row.consoleErrors.length} console`,
        row.failedRequests.length && `${row.failedRequests.length} failed req`,
        row.overflowX && 'overflow-x',
        row.devOverlay && 'dev overlay',
      ].filter(Boolean);
      console.log(
        `${String(row.status).padEnd(4)} ${String(size.width).padEnd(5)} ${surface.key.padEnd(18)} ${flags.join(', ')}`,
      );
    }
  }
  await browser.close();
  await writeFile(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`\n${manifest.length} captures → ${path.relative(process.cwd(), OUT)}`);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
