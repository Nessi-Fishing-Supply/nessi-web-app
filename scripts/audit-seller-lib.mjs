// Shared helpers for the seller-side signed-in audit (2026-12-02). Evidence gathering only.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

export const BASE = process.env.AUDIT_BASE ?? 'http://localhost:3001';
export const PASSWORD = 'password123';

export const SIZES = {
  390: { width: 390, height: 844, mobile: true },
  1440: { width: 1440, height: 900, mobile: false },
};

export const newContext = async (browser, width) => {
  const size = SIZES[width];
  return browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: size.mobile ? 2 : 1,
    isMobile: size.mobile,
    hasTouch: size.mobile,
  });
};

export const settle = async (page, ms = 400) => {
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(ms);
};

// Sign in through the shell's login dialog, as a person would.
export const signIn = async (page, email, password = PASSWORD) => {
  await page.goto(`${BASE}/?login=true`, { waitUntil: 'domcontentloaded' });
  await settle(page);
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[name="email"]').fill(email);
  await dialog.locator('input[name="password"]').fill(password);
  await dialog.getByRole('button', { name: /^sign in$/i }).click();
  await dialog.waitFor({ state: 'hidden', timeout: 15000 });
  await settle(page);
};

export const setShopContext = async (page, shopId, shopName) => {
  await page.evaluate(
    ([id, name]) => {
      localStorage.setItem(
        'nessi-context',
        JSON.stringify({
          state: { activeContext: { type: 'shop', shopId: id, shopName: name } },
          version: 0,
        }),
      );
    },
    [shopId, shopName],
  );
};

export const scrollThrough = async (page) => {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 100));
    }
    window.scrollTo(0, 0);
  });
};

export const watch = (page, base = BASE) => {
  const log = { consoleErrors: [], failedRequests: [] };
  page.on('console', (msg) => {
    if (msg.type() === 'error') log.consoleErrors.push(msg.text().slice(0, 300));
  });
  page.on('pageerror', (err) => log.consoleErrors.push(`pageerror: ${String(err).slice(0, 300)}`));
  page.on('response', (res) => {
    if (res.status() >= 400 && res.url().startsWith(base)) {
      log.failedRequests.push(`${res.status()} ${res.request().method()} ${res.url().replace(base, '')}`);
    }
  });
  return log;
};

export const shot = async (page, dir, name, fullPage = false) => {
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage });
};

// Screenshot a step and print what a person would read: headings, alerts/toasts, buttons.
export const step = async (page, dir, name, { full = false } = {}) => {
  await page.waitForTimeout(500);
  await shot(page, dir, name, full);
  const info = await page.evaluate(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const txt = (sel) =>
      [...document.querySelectorAll(sel)]
        .filter(vis)
        .map((e) => e.innerText.trim().replace(/\s+/g, ' ').slice(0, 160))
        .filter(Boolean);
    return {
      url: location.pathname + location.search,
      headings: txt('h1, h2, [role="dialog"] h2, [role="dialog"] h3'),
      alerts: txt('[role="alert"], [role="status"], [aria-live] '),
      errors: txt('[aria-invalid="true"] ~ *, [id$="-error"], .error, [class*="error"]'),
      buttons: txt('button, a[role="button"]').slice(0, 40),
    };
  });
  console.log(`\n## ${name}  ${info.url}`);
  console.log('  H:', JSON.stringify(info.headings));
  if (info.alerts.length) console.log('  ALERT:', JSON.stringify(info.alerts));
  if (info.errors.length) console.log('  ERR:', JSON.stringify(info.errors.slice(0, 10)));
  console.log('  B:', JSON.stringify(info.buttons));
  return info;
};
