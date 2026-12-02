// Audit capture, signed in: every surface a persona can reach, screenshotted at fixed widths.
//
// Companion to scripts/audit-capture.mjs (the signed-out capture). Written for the signed-in
// audits of 2026-12-02. It asserts nothing: it gathers evidence.
//
// Run against a production build (`next start`) with local Supabase up and
// supabase/seeds/audit-density.sql + supabase/seeds/journey-states.sql applied:
//   node scripts/audit-capture-signed-in.mjs [persona ...] [--base=http://localhost:3001]
// With no persona named, every persona below is captured.
//
// Structure: PERSONAS maps a persona key to its login and its surface list. To add a persona,
// add an entry; to add a surface to one, add a row to its `surfaces`. Shared lists
// (BUYER_CORE) keep two personas with the same journey from drifting apart.
//
// Output (git-ignored):
//   audit-captures/signed-in/<persona>/<width>/<surface>--fold.png
//   audit-captures/signed-in/<persona>/<width>/<surface>--full.png
//   audit-captures/signed-in/<persona>/manifest.json   status, final URL, console errors,
//                                                      failed requests, horizontal overflow
//
// As in the signed-out script: a fresh browser context per surface (seeded from the persona's
// saved storage state, so each shot starts from the same session and no client state leaks),
// and a scroll to the bottom before the full-page shot so lazy images have loaded.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const BASE = (args.find((a) => a.startsWith('--base=')) ?? '--base=http://localhost:3001').slice(7);
const ONLY = args.filter((a) => !a.startsWith('--'));
const PASSWORD = 'password123'; // audit-density.sql; local only

const OUT_ROOT = path.join(process.cwd(), 'audit-captures', 'signed-in');
const SIZES = [
  { width: 390, height: 844, mobile: true },
  { width: 1440, height: 900, mobile: false },
];

// Seeded ids (supabase/seeds/journey-states.sql)
const ORDER = (n) => `7e570002-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
const OFFER_THREAD_DANA = '7e570004-0000-4000-8000-000000000001';
const TFO_ROD_LISTING = 'b0000006-0000-4000-8000-000000000006';

// What every buyer persona can reach. Data-specific rows live on the persona.
const BUYER_CORE = [
  { key: 'home', path: '/' },
  { key: 'account-hub', path: '/dashboard' },
  { key: 'orders', path: '/dashboard/orders' },
  { key: 'messages', path: '/dashboard/messages' },
  { key: 'saved', path: '/dashboard/watchlist' },
  { key: 'following', path: '/dashboard/following' },
  { key: 'notifications', path: '/dashboard/notifications' },
  { key: 'account-settings', path: '/dashboard/account' },
  { key: 'blocked-members', path: '/dashboard/account/blocked-members' },
  { key: 'cart', path: '/cart' },
  { key: 'checkout-empty', path: '/checkout' },
  { key: 'checkout-complete-bare', path: '/checkout/complete' },
  { key: 'onboarding-done', path: '/onboarding' },
  { key: 'listing', path: `/listing/${TFO_ROD_LISTING}` },
  { key: 'search', path: '/search' },
  { key: 'sell', path: '/sell' },
  { key: 'buying', path: '/buying' },
  { key: 'help', path: '/help' },
  { key: 'reset-password', path: '/auth/reset-password' },
];

// Seller side: what every selling persona can reach.
const KYLE_LISTING = 'b0000002-0000-4000-8000-000000000002';
const TOM_FENWICK = 'b0000004-0000-4000-8000-000000000004';
const OFFER_THREAD_KYLE = '7e570004-0000-4000-8000-000000000002';
const OZARK_SHOP = '66660001-0000-4000-8000-000000000001';
const OSPREY_SHOP = '44444444-4444-4444-4444-444444444444';
const SELLER_CORE = [
  { key: 'account-hub', path: '/dashboard' },
  { key: 'sell', path: '/sell' },
  { key: 'listings', path: '/dashboard/listings' },
  { key: 'listing-new', path: '/dashboard/listings/new' },
  { key: 'sales', path: '/dashboard/sales' },
  { key: 'payouts', path: '/dashboard/payouts' },
  { key: 'messages', path: '/dashboard/messages' },
  { key: 'notifications', path: '/dashboard/notifications' },
  { key: 'account-settings', path: '/dashboard/account' },
  { key: 'shop-create', path: '/dashboard/shop/create' },
];
const SHOP_OWNER = [
  { key: 'shop-settings', path: '/dashboard/shop/settings' },
  { key: 'shop-roles', path: '/dashboard/shop/roles' },
];

const PERSONAS = {
  dana: {
    email: 'dana@nessi.test',
    surfaces: [
      ...BUYER_CORE,
      { key: 'own-profile', path: '/member/dana-rivers' },
      { key: 'order-01-paid', path: `/dashboard/orders?orderId=${ORDER(1)}` },
      { key: 'order-02-shipped', path: `/dashboard/orders?orderId=${ORDER(2)}` },
      { key: 'order-03-delivered', path: `/dashboard/orders?orderId=${ORDER(3)}` },
      { key: 'order-05-released', path: `/dashboard/orders?orderId=${ORDER(5)}` },
      { key: 'order-06-reviewed', path: `/dashboard/orders?orderId=${ORDER(6)}` },
      { key: 'order-09-pickup', path: `/dashboard/orders?orderId=${ORDER(9)}` },
      { key: 'thread-offer', path: `/dashboard/messages/${OFFER_THREAD_DANA}` },
      { key: 'menu-open', path: '/', action: 'account-menu' },
    ],
  },
  earl: { email: 'earl@nessi.test', surfaces: [...BUYER_CORE] },
  sam: { email: 'sam@nessi.test', surfaces: [...BUYER_CORE] },
  dev: { email: 'dev@nessi.test', surfaces: [...BUYER_CORE] },
  // Seller side (docs/audits/2026-12-02-signed-in-audit-seller.md). Kyle and Tom sell as members;
  // Hank owns Ozark Bait & Barrel, Mara (osprey@nessi.test) owns Osprey Tackle. The `-shop`
  // personas sign in as the owner and act as the shop (persona.shop sets the context store).
  kyle: {
    email: 'kyle@nessi.test',
    surfaces: [
      ...SELLER_CORE,
      { key: 'own-profile', path: '/member/kyle-holloway' },
      { key: 'edit-listing', path: `/dashboard/listings/${KYLE_LISTING}/edit` },
    ],
  },
  // Tom has the seeded seller orders (delivered, disputed, pickup) and a countered offer; only
  // the surfaces his data changes are captured again.
  tom: {
    email: 'tom@nessi.test',
    surfaces: [
      { key: 'account-hub', path: '/dashboard' },
      { key: 'listings', path: '/dashboard/listings' },
      { key: 'sales', path: '/dashboard/sales' },
      { key: 'messages', path: '/dashboard/messages' },
      { key: 'edit-listing', path: `/dashboard/listings/${TOM_FENWICK}/edit` },
      { key: 'thread-offer-countered', path: `/dashboard/messages/${OFFER_THREAD_KYLE}` },
      { key: 'menu-open', path: '/', action: 'account-menu' },
    ],
  },
  hank: {
    email: 'hank@nessi.test',
    surfaces: [
      { key: 'account-hub', path: '/dashboard' },
      { key: 'menu-open', path: '/', action: 'account-menu' },
    ],
  },
  'hank-shop': {
    email: 'hank@nessi.test',
    shop: { id: OZARK_SHOP, name: 'Ozark Bait & Barrel' },
    surfaces: [
      { key: 'account-hub', path: '/dashboard' },
      { key: 'listings', path: '/dashboard/listings' },
      { key: 'sales', path: '/dashboard/sales' },
      { key: 'messages', path: '/dashboard/messages' },
      ...SHOP_OWNER,
      { key: 'public-shop', path: '/shop/ozark-bait-and-barrel' },
      { key: 'menu-open', path: '/', action: 'account-menu' },
    ],
  },
  mara: {
    email: 'osprey@nessi.test',
    surfaces: [
      { key: 'account-hub', path: '/dashboard' },
      { key: 'listings', path: '/dashboard/listings' },
    ],
  },
  'mara-shop': {
    email: 'osprey@nessi.test',
    shop: { id: OSPREY_SHOP, name: 'Osprey Tackle' },
    surfaces: [
      { key: 'account-hub', path: '/dashboard' },
      { key: 'listings', path: '/dashboard/listings' },
      ...SHOP_OWNER,
      { key: 'public-shop', path: '/shop/osprey-tackle' },
    ],
  },
};

// Signed in, the session heartbeat and polling keep the network busy, so `networkidle` alone
// would burn its full timeout on every shot. Wait for `load`, then give idle a short window.
const settle = async (page) => {
  await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(600);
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

// Sign in the way a person does: the dialog that /?login=true opens.
const signIn = async (browser, persona, statePath) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/?login=true`, { waitUntil: 'domcontentloaded' });
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[name="email"]').fill(persona.email);
  await dialog.locator('input[name="password"]').fill(PASSWORD);
  await dialog.getByRole('button', { name: /^sign in$/i }).click();
  await dialog.waitFor({ state: 'hidden', timeout: 15000 });
  await settle(page);
  if (persona.shop) {
    // Act as the shop: the same persisted value the context switcher writes.
    await page.evaluate(({ id, name }) => {
      const activeContext = { type: 'shop', shopId: id, shopName: name };
      localStorage.setItem(
        'nessi-context',
        JSON.stringify({ state: { activeContext }, version: 0 }),
      );
    }, persona.shop);
  }
  await context.storageState({ path: statePath });
  await context.close();
};

const runAction = async (page, action) => {
  if (action === 'account-menu') {
    const trigger = page.getByRole('button', { name: /account/i }).first();
    await trigger.click().catch(() => {});
    await page.waitForTimeout(500);
  }
};

const captureOne = async (browser, statePath, outDir, surface, size) => {
  const context = await browser.newContext({
    storageState: statePath,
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
  page.on('requestfailed', (req) => {
    const err = req.failure()?.errorText ?? '';
    // Aborted prefetches and RSC requests cancelled by navigation are not failures.
    if (err.includes('ERR_ABORTED')) return;
    failedRequests.push(`FAILED ${req.method()} ${req.url()} ${err}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && res.url() !== `${BASE}${surface.path}`) {
      failedRequests.push(`${res.status()} ${res.request().method()} ${res.url()}`);
    }
  });

  const response = await page.goto(`${BASE}${surface.path}`, { waitUntil: 'domcontentloaded' });
  await settle(page);
  if (surface.action) await runAction(page, surface.action);

  const probe = await page.evaluate(() => {
    const de = document.documentElement;
    const offenders = [];
    if (de.scrollWidth > de.clientWidth) {
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.right > de.clientWidth + 1 && r.width > 0) {
          offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`);
          if (offenders.length >= 5) break;
        }
      }
    }
    return {
      overflowX: de.scrollWidth > de.clientWidth,
      overflowOffenders: offenders,
      h1Count: document.querySelectorAll('h1').length,
      h1: document.querySelector('h1')?.textContent?.trim().slice(0, 80) ?? null,
    };
  });

  const dir = path.join(outDir, String(size.width));
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${surface.key}--fold.png`) });
  if (!surface.action) {
    await scrollThrough(page);
    await settle(page);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(dir, `${surface.key}--full.png`), fullPage: true });
  }

  const finalUrl = page.url().replace(BASE, '');
  await context.close();
  return {
    surface: surface.key,
    url: surface.path,
    finalUrl,
    width: size.width,
    status: response?.status() ?? null,
    consoleErrors,
    failedRequests,
    ...probe,
  };
};

const main = async () => {
  const keys = ONLY.length ? ONLY : Object.keys(PERSONAS);
  const browser = await chromium.launch();
  try {
    for (const key of keys) {
      const persona = PERSONAS[key];
      if (!persona) throw new Error(`Unknown persona "${key}"`);
      const outDir = path.join(OUT_ROOT, key);
      await mkdir(outDir, { recursive: true });
      const statePath = path.join(outDir, 'storage-state.json');
      await signIn(browser, persona, statePath);
      console.log(`\n== ${key} (${persona.email}) signed in`);

      const manifest = [];
      for (const surface of persona.surfaces) {
        for (const size of SIZES) {
          const row = await captureOne(browser, statePath, outDir, surface, size);
          manifest.push(row);
          const flags = [
            row.finalUrl !== surface.path && `→ ${row.finalUrl}`,
            row.consoleErrors.length && `${row.consoleErrors.length} console`,
            row.failedRequests.length && `${row.failedRequests.length} failed req`,
            row.overflowX && 'overflow-x',
            row.h1Count !== 1 && `${row.h1Count} h1`,
          ].filter(Boolean);
          console.log(
            `${String(row.status).padEnd(4)} ${String(size.width).padEnd(5)} ${surface.key.padEnd(24)} ${flags.join(', ')}`,
          );
        }
      }
      await writeFile(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
    }
  } finally {
    await browser.close();
  }
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
