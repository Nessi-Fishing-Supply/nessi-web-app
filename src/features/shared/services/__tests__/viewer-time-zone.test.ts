import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const cookieJar = new Map<string, string>();
const headerBag = new Map<string, string>();

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined),
  }),
  headers: async () => ({ get: (name: string) => headerBag.get(name) ?? null }),
}));

import { getViewerTimeZone } from '../viewer-time-zone';

describe('getViewerTimeZone', () => {
  beforeEach(() => {
    cookieJar.clear();
    headerBag.clear();
  });

  it('uses the zone the browser wrote to the cookie', async () => {
    cookieJar.set('nessi-tz', encodeURIComponent('America/Chicago'));
    headerBag.set('x-vercel-ip-timezone', 'Europe/Paris');
    expect(await getViewerTimeZone()).toBe('America/Chicago');
  });

  it('falls back to the zone Vercel guesses from the IP on a first visit', async () => {
    headerBag.set('x-vercel-ip-timezone', 'America/Denver');
    expect(await getViewerTimeZone()).toBe('America/Denver');
  });

  it('ignores a cookie that is not a real zone and uses the header', async () => {
    cookieJar.set('nessi-tz', 'Not/AZone');
    headerBag.set('x-vercel-ip-timezone', 'America/New_York');
    expect(await getViewerTimeZone()).toBe('America/New_York');
  });

  it('falls back to UTC when neither is there or the header is not a real zone', async () => {
    expect(await getViewerTimeZone()).toBe('UTC');
    headerBag.set('x-vercel-ip-timezone', 'Mars/Olympus');
    expect(await getViewerTimeZone()).toBe('UTC');
  });
});
