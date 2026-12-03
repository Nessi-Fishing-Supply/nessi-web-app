// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  verifyOtp: vi.fn(),
  getUser: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
  exchangeCodeForSession: vi.fn(),
}));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => ({ auth }) }));
// The pre-check that an address belongs to the link's account, before the token is spent.
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: () => ({ rpc }) }));

import { GET, POST } from '../route';

const ORIGIN = 'http://localhost:3000';

const post = (fields: Record<string, string>, origin: string | null = ORIGIN) =>
  POST(
    new Request(`${ORIGIN}/api/auth/callback`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        ...(origin ? { origin } : {}),
      },
      body: new URLSearchParams(fields).toString(),
    }),
  );

describe('/api/auth/callback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.getUser.mockResolvedValue({ data: { user: null } });
    rpc.mockResolvedValue({ data: 'match', error: null });
  });

  it('never verifies on GET: a link only opens the confirm page, naming the account', async () => {
    const res = await GET(
      new Request(`${ORIGIN}/api/auth/callback?token_hash=abc&type=signup&email=a%40b.co`),
    );
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    const to = new URL(res.headers.get('location')!);
    expect(to.pathname).toBe('/auth/confirm');
    expect(to.searchParams.get('token_hash')).toBe('abc');
    expect(to.searchParams.get('email')).toBe('a@b.co');
  });

  it('refuses flows the app does not use (magic links, invites, OAuth codes)', async () => {
    for (const q of ['token_hash=abc&type=magiclink', 'token_hash=abc&type=invite', 'code=xyz']) {
      const res = await GET(new Request(`${ORIGIN}/api/auth/callback?${q}`));
      expect(res.headers.get('location')).toContain('auth_error=true');
    }
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it('refuses a cross-site POST (login CSRF)', async () => {
    const res = await post(
      { token_hash: 'abc', type: 'signup', email: 'attacker@x.co' },
      'https://evil.example',
    );
    expect(res.status).toBe(403);
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });

  it('signs out again when the link was for a different account than the page named', async () => {
    // The pre-check is unavailable (say, a database without the function): the check after
    // verifying still undoes a session for the wrong account.
    rpc.mockResolvedValue({ data: null, error: { message: 'function does not exist' } });
    auth.verifyOtp.mockResolvedValue({
      data: { user: { email: 'attacker@x.co' } },
      error: null,
    });
    const res = await post({ token_hash: 'abc', type: 'signup', email: 'victim@x.co' });
    expect(auth.signOut).toHaveBeenCalled();
    const to = new URL(res.headers.get('location')!);
    expect(to.pathname).toBe('/auth/confirm');
    expect(to.searchParams.get('state')).toBe('expired');
  });

  describe('a link that named its account (with email)', () => {
    it('continues when the token belongs to that account', async () => {
      auth.verifyOtp.mockResolvedValue({ data: { user: { email: 'a@b.co' } }, error: null });
      const res = await post({ token_hash: 'abc', type: 'signup', email: 'a@b.co' });
      expect(rpc).toHaveBeenCalledWith('auth_link_email_matches', {
        p_token_hash: 'abc',
        p_email: 'a@b.co',
      });
      expect(res.headers.get('location')).toBe(`${ORIGIN}/?verified=true`);
    });

    it('refuses a crafted link naming another account, without spending its token', async () => {
      rpc.mockResolvedValue({ data: 'mismatch', error: null });
      const res = await post({ token_hash: 'abc', type: 'signup', email: 'victim@x.co' });
      expect(auth.verifyOtp).not.toHaveBeenCalled();
      const to = new URL(res.headers.get('location')!);
      expect(to.pathname).toBe('/auth/confirm');
      expect(to.searchParams.get('state')).toBe('mismatch');
      expect(to.searchParams.get('token_hash')).toBe('abc');
    });
  });

  describe('a link sent without an email (old template)', () => {
    it('continues once the member enters the address the link was sent to', async () => {
      auth.verifyOtp.mockResolvedValue({ data: { user: { email: 'a@b.co' } }, error: null });
      const res = await post({ token_hash: 'abc', type: 'recovery', entered_email: ' A@b.co ' });
      expect(rpc).toHaveBeenCalledWith('auth_link_email_matches', {
        p_token_hash: 'abc',
        p_email: 'a@b.co',
      });
      expect(auth.verifyOtp).toHaveBeenCalled();
      expect(res.headers.get('location')).toBe(`${ORIGIN}/auth/reset-password?step=password`);
    });

    it('sends the member back to try again when the address is not the account', async () => {
      rpc.mockResolvedValue({ data: 'mismatch', error: null });
      const res = await post({ token_hash: 'abc', type: 'recovery', entered_email: 'me@x.co' });
      expect(auth.verifyOtp).not.toHaveBeenCalled();
      const to = new URL(res.headers.get('location')!);
      expect(to.pathname).toBe('/auth/confirm');
      expect(to.searchParams.get('state')).toBe('mismatch');
      // The token is still good: the page can ask again.
      expect(to.searchParams.get('token_hash')).toBe('abc');
      expect(to.searchParams.get('email')).toBeNull();
    });

    it('asks for the address rather than verifying when none was entered', async () => {
      const res = await post({ token_hash: 'abc', type: 'signup' });
      expect(auth.verifyOtp).not.toHaveBeenCalled();
      const to = new URL(res.headers.get('location')!);
      expect(to.pathname).toBe('/auth/confirm');
      expect(to.searchParams.get('token_hash')).toBe('abc');
    });
  });

  it('a reused or unknown token offers a new link instead of a dead end', async () => {
    rpc.mockResolvedValue({ data: 'unknown', error: null });
    const res = await post({ token_hash: 'used', type: 'signup', email: 'a@b.co' });
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    const to = new URL(res.headers.get('location')!);
    expect(to.pathname).toBe('/auth/confirm');
    expect(to.searchParams.get('state')).toBe('expired');
    expect(to.searchParams.get('type')).toBe('signup');
    expect(to.searchParams.get('email')).toBe('a@b.co');
    expect(to.searchParams.get('token_hash')).toBeNull();
  });

  it('an expired token (refused by the auth server) offers a new link too', async () => {
    auth.verifyOtp.mockResolvedValue({
      data: { user: null },
      error: { message: 'Email link is invalid or has expired' },
    });
    const res = await post({ token_hash: 'old', type: 'signup', email: 'a@b.co' });
    const to = new URL(res.headers.get('location')!);
    expect(to.pathname).toBe('/auth/confirm');
    expect(to.searchParams.get('state')).toBe('expired');
  });

  it('confirms the named account after the member chose to continue', async () => {
    auth.verifyOtp.mockResolvedValue({ data: { user: { email: 'a@b.co' } }, error: null });
    const res = await post({ token_hash: 'abc', type: 'recovery', email: 'A@b.co' });
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe(`${ORIGIN}/auth/reset-password?step=password`);
  });

  it('an email change acts only on the signed-in account it was sent to', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { email: 'someone@else.co' } } });
    const res = await post({ token_hash: 'abc', type: 'email_change', email: 'a@b.co' });
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    expect(res.headers.get('location')).toContain('auth_error=true');
  });
});
