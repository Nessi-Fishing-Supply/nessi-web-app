// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import {
  PREFERENCES_COOKIE,
  parsePreferencesCookie,
} from '@/features/personalization/utils/preferences';
import { DELETE, PATCH, POST } from '../route';

const URL = 'https://nessi.test/api/personalization/preferences';

function request(
  method: 'POST' | 'PATCH' | 'DELETE',
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return new NextRequest(URL, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('POST /api/personalization/preferences', () => {
  it('stores validated answers in a long-lived, server-only cookie', async () => {
    const response = await POST(
      request('POST', { state: 'co', styles: ['fly', 'made-up'], brands: ['Orvis'] }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');

    const cookie = response.cookies.get(PREFERENCES_COOKIE);
    expect(parsePreferencesCookie(cookie?.value)).toEqual({
      state: 'CO',
      near: null,
      styles: ['fly'],
      categories: [],
      brands: ['Orvis'],
    });
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('lax');
    expect(cookie?.path).toBe('/');
    expect(cookie?.secure).toBe(true);
    expect(cookie?.maxAge).toBe(60 * 60 * 24 * 400);
  });

  it('leaves Secure off over plain HTTP, so a local build keeps its cookie', async () => {
    const response = await POST(
      new NextRequest('http://localhost:3001/api/personalization/preferences', {
        method: 'POST',
        body: JSON.stringify({ styles: ['bass'] }),
      }),
    );
    expect(response.cookies.get(PREFERENCES_COOKIE)?.secure).toBeFalsy();
  });

  it.each([
    ['an empty answer', { styles: [], brands: [] }],
    ['only unknown values', { state: 'ZZ', styles: ['nope'] }],
    ['a body that is not an object', '"fly"'],
    ['a body that is not JSON', 'state=CO'],
    ['an oversized body', { brands: Array.from({ length: 40 }, () => 'x'.repeat(200)) }],
  ])('refuses %s and sets no cookie', async (_label, body) => {
    const response = await POST(request('POST', body));
    expect(response.status).toBe(400);
    expect(response.cookies.get(PREFERENCES_COOKIE)).toBeUndefined();
  });

  it('refuses a request another site made', async () => {
    const response = await POST(
      request('POST', { styles: ['fly'] }, { 'sec-fetch-site': 'cross-site' }),
    );
    expect(response.status).toBe(403);
    expect(response.cookies.get(PREFERENCES_COOKIE)).toBeUndefined();
  });

  it('accepts the site’s own request', async () => {
    const response = await POST(
      request('POST', { styles: ['fly'] }, { 'sec-fetch-site': 'same-origin' }),
    );
    expect(response.status).toBe(200);
  });
});

describe('DELETE /api/personalization/preferences', () => {
  it('expires the cookie', async () => {
    const response = await DELETE(request('DELETE'));
    expect(response.status).toBe(200);
    const cookie = response.cookies.get(PREFERENCES_COOKIE);
    expect(cookie?.value).toBe('');
    expect(cookie?.maxAge).toBe(0);
  });

  it('refuses a request another site made', async () => {
    const response = await DELETE(request('DELETE', undefined, { 'sec-fetch-site': 'cross-site' }));
    expect(response.status).toBe(403);
  });
});

describe('PATCH /api/personalization/preferences', () => {
  const stored = (response: Response) =>
    parsePreferencesCookie(
      decodeURIComponent(
        /nessi_prefs=([^;]*)/.exec(response.headers.get('set-cookie') ?? '')?.[1] ?? '',
      ),
    );

  it('saves a rounded location and keeps the picks already in the cookie', async () => {
    const response = await PATCH(
      request(
        'PATCH',
        { state: 'TN', near: { lat: 36.1627, lng: -86.7816 }, styles: ['ice'] },
        { cookie: `${PREFERENCES_COOKIE}=${encodeURIComponent('2~CO~~fly~rods~Orvis')}` },
      ),
    );

    expect(response.status).toBe(200);
    // Only the place changed: the style sent along with it was not taken.
    expect(stored(response)).toEqual({
      state: 'TN',
      near: { lat: 36.2, lng: -86.8 },
      styles: ['fly'],
      categories: ['rods'],
      brands: ['Orvis'],
    });
  });

  it('starts a cookie for a visitor who has none', async () => {
    const response = await PATCH(request('PATCH', { near: { lat: 44.98, lng: -93.27 } }));
    expect(stored(response)).toMatchObject({ state: 'MN', near: { lat: 45, lng: -93.3 } });
  });

  it.each([
    ['a location outside the country', { near: { lat: 51.5, lng: -0.1 } }],
    ['no location at all', {}],
    ['a body that is not an object', '[1,2]'],
    ['malformed JSON', '{'],
  ])('answers 400 and sets nothing for %s', async (_label, body) => {
    const response = await PATCH(request('PATCH', body));
    expect(response.status).toBe(400);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('refuses a request another site made', async () => {
    const response = await PATCH(
      request('PATCH', { state: 'TN' }, { 'sec-fetch-site': 'cross-site' }),
    );
    expect(response.status).toBe(403);
    expect(response.headers.get('set-cookie')).toBeNull();
  });
});
