import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { devices, test, expect, type Browser, type Page } from '@playwright/test';
import { signIn } from '../support/accounts';

/**
 * Core Web Vitals guardrails on a throttled phone (audit 2026-12-03, section 4).
 *
 * Run with `pnpm e2e:perf` against a production build (`next start` on :3001, the dense audit
 * seed loaded). Not part of `pnpm e2e`: the `perf` project only exists when `E2E_PERF=1`.
 *
 * Per key page, on Slow 4G (562.5 ms RTT, 1.44 Mbps) and 4x CPU through CDP, from a cold context:
 * - the LCP element is the expected one, and it is in the server HTML (not rendered after a
 *   browser fetch);
 * - CLS after load + 3 s is under 0.1, and no layout shift comes from the footer;
 * - FCP, LCP, CLS and one interaction's latency are written to `e2e/.results/perf-report.json`.
 *   Absolute timings are recorded, never asserted: lab numbers on a shared machine are for
 *   comparing runs, not for failing them.
 */

const CLS_LIMIT = 0.1;
/** The audit's phone: 390x844 at DPR 3, touch. */
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent: devices['iPhone 13'].userAgent,
  // Contexts made from `browser` do not inherit the config's `use`, so the base URL is restated.
  baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3001',
};
const SETTLE_MS = 3000;
const SEEDED_MEMBER = { email: 'kyle@nessi.test', password: 'password123' };

type LcpExpectation =
  /** The LCP element (or the image inside it) matches this selector. */
  | { kind: 'selector'; selector: string }
  /** Real content in `main`: not the footer, not a skeleton. For text-led signed-in pages. */
  | { kind: 'content' };

interface KeyPage {
  name: string;
  path: string;
  signedIn?: boolean;
  lcp: LcpExpectation;
}

/*
 * The `data-lcp` hooks name the one priority image per page (audit rule 2.6.1): `home-hero`
 * (HomeHero), `category-hero` (CategoryHero), `listing-photo` (PhotoGallery photo 1),
 * `shop-hero` (ShopHeroBanner) and `card-photo` (the one `ListingCard` given `preload`). Each sits
 * on the preloaded image itself, so a match also proves the preloaded image is the LCP. Text-led
 * signed-in pages (cart, orders, inbox, the account hub) assert real content in `main` instead.
 */
const PAGES: KeyPage[] = [
  { name: 'home', path: '/', lcp: { kind: 'selector', selector: '[data-lcp="home-hero"]' } },
  {
    name: 'search',
    path: '/search?q=reel',
    lcp: { kind: 'selector', selector: 'section[aria-label^="Results for"] img' },
  },
  {
    name: 'category',
    path: '/category/reels',
    // The header's photo is a small frame beside the title; the first card is the LCP.
    lcp: { kind: 'selector', selector: '[data-lcp="card-photo"]' },
  },
  {
    // A seeded active listing with photos (audit-density seed): gallery photo 1 is the LCP.
    name: 'listing',
    path: '/listing/a0000006-0000-4000-8000-000000000006',
    lcp: { kind: 'selector', selector: '[data-lcp="listing-photo"]' },
  },
  {
    // A shop with a hero banner: the banner. (Without one, the first card: `card-photo`.)
    name: 'shop',
    path: '/shop/ozark-bait-and-barrel',
    lcp: { kind: 'selector', selector: '[data-lcp="shop-hero"]' },
  },
  {
    // A member profile: the first card's photo, never the avatar.
    name: 'member',
    path: '/member/dev-okafor',
    lcp: { kind: 'selector', selector: '[data-lcp="card-photo"]' },
  },
  { name: 'cart', path: '/cart', signedIn: true, lcp: { kind: 'content' } },
  { name: 'orders', path: '/dashboard/orders', signedIn: true, lcp: { kind: 'content' } },
  { name: 'inbox', path: '/dashboard/messages', signedIn: true, lcp: { kind: 'content' } },
  { name: 'hub', path: '/dashboard', signedIn: true, lcp: { kind: 'content' } },
];

/** In the page before any script: records paint, LCP, layout shifts and event timing. */
function installObservers() {
  type Shift = { value: number; footer: boolean; nodes: string[] };
  const w = window as unknown as {
    __perf: {
      fcp: number | null;
      lcp: { time: number; element: Element | null } | null;
      shifts: Shift[];
      events: number[];
    };
  };
  w.__perf = { fcp: null, lcp: null, shifts: [], events: [] };
  const describe = (node: Node | null) =>
    node instanceof Element
      ? `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ''}${node.getAttribute('aria-label') ? `[${node.getAttribute('aria-label')}]` : ''}`
      : String(node?.nodeName ?? 'unknown');

  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.name === 'first-contentful-paint') w.__perf.fcp = entry.startTime;
    }
  }).observe({ type: 'paint', buffered: true });

  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as unknown as { startTime: number; element: Element }[]) {
      w.__perf.lcp = { time: entry.startTime, element: entry.element };
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });

  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as unknown as {
      value: number;
      hadRecentInput: boolean;
      sources?: { node: Node | null }[];
    }[]) {
      if (entry.hadRecentInput) continue;
      const nodes = (entry.sources ?? []).map((s) => s.node);
      w.__perf.shifts.push({
        value: entry.value,
        footer: nodes.some(
          (n) => n instanceof Element && !!n.closest('footer, [role="contentinfo"]'),
        ),
        nodes: nodes.map(describe),
      });
    }
  }).observe({ type: 'layout-shift', buffered: true });

  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as unknown as { duration: number }[]) {
      w.__perf.events.push(entry.duration);
    }
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
}

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 562.5,
    downloadThroughput: (1.44 * 1024 * 1024) / 8,
    uploadThroughput: (675 * 1024) / 8,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
}

let memberState: Awaited<ReturnType<ReturnType<Page['context']>['storageState']>> | undefined;

async function signedInState(browser: Browser) {
  if (memberState) return memberState;
  const context = await browser.newContext({ ...PHONE });
  const page = await context.newPage();
  await page.goto('/');
  await signIn(page, SEEDED_MEMBER);
  memberState = await context.storageState();
  await context.close();
  return memberState;
}

const report: Record<string, unknown>[] = [];

test.describe.configure({ mode: 'serial' });

test.afterAll(() => {
  const dir = path.resolve(__dirname, '../.results');
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, 'perf-report.json'),
    JSON.stringify({ at: new Date().toISOString(), pages: report }, null, 2),
  );
});

for (const key of PAGES) {
  test(`${key.name}: LCP element in the HTML, CLS < ${CLS_LIMIT}, no footer shift`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      ...PHONE,
      storageState: key.signedIn ? await signedInState(browser) : undefined,
    });
    const page = await context.newPage();
    await page.addInitScript(installObservers);
    await throttle(page);

    await page.goto(key.path, { waitUntil: 'load', timeout: 60_000 });
    await page.waitForTimeout(SETTLE_MS);

    // One interaction for the INP record: a tap on the page heading (no navigation).
    await page
      .locator('h1')
      .first()
      .click({ force: true })
      .catch(() => {});
    await page.waitForTimeout(500);

    const result = await page.evaluate(
      ({ lcp }) => {
        const perf = (window as unknown as { __perf: any }).__perf;
        const element: Element | null = perf.lcp?.element ?? null;
        const img = element?.tagName === 'IMG' ? (element as HTMLImageElement) : null;
        const matches = !element
          ? false
          : lcp.kind === 'selector'
            ? element.matches(lcp.selector) ||
              !!element.closest(lcp.selector) ||
              !!element.querySelector(lcp.selector)
            : !!element.closest('main') &&
              !element.closest('footer, [role="contentinfo"]') &&
              !element.closest('[aria-busy="true"]');
        return {
          fcp: perf.fcp,
          lcpTime: perf.lcp?.time ?? null,
          lcpTag: element?.tagName.toLowerCase() ?? null,
          lcpSrcAttr: img?.getAttribute('src') ?? null,
          lcpText: img
            ? null
            : (element?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60),
          lcpMatches: matches,
          cls: perf.shifts.reduce((sum: number, s: { value: number }) => sum + s.value, 0),
          footerShifts: perf.shifts.filter((s: { footer: boolean }) => s.footer),
          shiftNodes: perf.shifts.flatMap((s: { nodes: string[] }) => s.nodes),
          worstEvent: perf.events.length ? Math.max(...perf.events) : null,
        };
      },
      { lcp: key.lcp },
    );

    // The server HTML for the same URL and cookies: was the LCP element in it?
    const html = await (await context.request.get(key.path)).text();
    const visibleText = html
      .replace(/<script[\s\S]*?<\/script>/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ');
    const inHtml = result.lcpSrcAttr
      ? html.includes(result.lcpSrcAttr.replace(/&/g, '&amp;')) || html.includes(result.lcpSrcAttr)
      : !!result.lcpText && visibleText.includes(result.lcpText);

    report.push({ page: key.name, path: key.path, ...result, inHtml });
    await context.close();

    expect(result.lcpTime, 'an LCP entry was recorded').not.toBeNull();
    expect(
      result.lcpMatches,
      `LCP was <${result.lcpTag}> "${result.lcpSrcAttr ?? result.lcpText}", expected ${
        key.lcp.kind === 'selector' ? key.lcp.selector : 'content in main'
      }`,
    ).toBe(true);
    expect(inHtml, 'the LCP element is in the server HTML').toBe(true);
    expect(result.footerShifts, 'no layout shift moves the footer').toEqual([]);
    expect(result.cls, `CLS (shifted: ${result.shiftNodes.join(', ')})`).toBeLessThan(CLS_LIMIT);
  });
}
