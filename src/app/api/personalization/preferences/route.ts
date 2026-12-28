import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import {
  PREFERENCES_COOKIE,
  PREFERENCES_COOKIE_MAX_AGE,
  parsePreferencesCookie,
  sanitizePreferences,
  serializePreferences,
} from '@/features/personalization/utils/preferences';

/** A preferences body is a few hundred bytes. Anything near this is not one. */
const MAX_BODY_BYTES = 4096;

/**
 * A browser says where a request came from. This endpoint only ever answers the site's own pages,
 * so a request another site made on the visitor's behalf is refused. Requests with no
 * `Sec-Fetch-Site` (old browsers, non-browser clients) pass: the cookie holds nothing worth
 * forging, and the check exists to stop a third-party page from rewriting someone's picks.
 */
function isCrossSite(request: NextRequest): boolean {
  const site = request.headers.get('sec-fetch-site');
  return site !== null && site !== 'same-origin' && site !== 'none';
}

/**
 * `Secure` whenever the request arrived over HTTPS, which is always in production. Keyed on the
 * request rather than NODE_ENV so the local production build (`pnpm demo:serve`, plain HTTP on
 * localhost) still gets its cookie in Safari, which drops a `Secure` cookie sent over HTTP.
 */
function isHttps(request: NextRequest): boolean {
  const forwarded = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  return (forwarded ?? request.nextUrl.protocol.replace(':', '')) === 'https';
}

const cookieOptions = (request: NextRequest) =>
  ({
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps(request),
  }) as const;

const forbidden = () =>
  NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: AUTH_CACHE_HEADERS });

/** The request body as JSON, or null when it is missing, malformed or too large to be ours. */
async function readBody(request: NextRequest): Promise<unknown> {
  try {
    const text = await request.text();
    return text.length <= MAX_BODY_BYTES ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

/** Validate, then answer with the cleaned preferences and the cookie that remembers them. */
function remember(request: NextRequest, input: unknown, problem: string) {
  const preferences = sanitizePreferences(input);
  if (!preferences) {
    return NextResponse.json({ error: problem }, { status: 400, headers: AUTH_CACHE_HEADERS });
  }

  const response = NextResponse.json({ preferences }, { headers: AUTH_CACHE_HEADERS });
  response.cookies.set(PREFERENCES_COOKIE, serializePreferences(preferences), {
    ...cookieOptions(request),
    maxAge: PREFERENCES_COOKIE_MAX_AGE,
  });
  return response;
}

// Remember what a visitor fishes for, so Home can show gear picked for them
export async function POST(request: NextRequest) {
  if (isCrossSite(request)) return forbidden();
  return remember(
    request,
    await readBody(request),
    'Pick at least one thing so we have something to go on.',
  );
}

// Remember roughly where a visitor is, keeping their other picks, so gear near them comes first
export async function PATCH(request: NextRequest) {
  if (isCrossSite(request)) return forbidden();

  const body = await readBody(request);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return remember(request, null, 'That location could not be read.');
  }

  // Only the place changes. Everything else is what the cookie already holds, re-validated.
  const { state, near } = body as Record<string, unknown>;
  const saved = parsePreferencesCookie(request.cookies.get(PREFERENCES_COOKIE)?.value);
  return remember(request, { ...saved, state, near }, 'That location could not be read.');
}

// Forget a visitor's fishing preferences and stop tailoring Home to them
export async function DELETE(request: NextRequest) {
  if (isCrossSite(request)) return forbidden();

  const response = NextResponse.json({ success: true }, { headers: AUTH_CACHE_HEADERS });
  response.cookies.set(PREFERENCES_COOKIE, '', { ...cookieOptions(request), maxAge: 0 });
  return response;
}
