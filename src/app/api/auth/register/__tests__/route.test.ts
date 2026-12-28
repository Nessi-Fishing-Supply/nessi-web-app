// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from '../route';

vi.mock('@/libs/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}));

vi.mock('@/features/auth/validations/server', () => ({
  validateRegisterInput: vi.fn(),
}));

import { createAdminClient } from '@/libs/supabase/admin';
import { validateRegisterInput } from '@/features/auth/validations/server';
import { TERMS_VERSION } from '@/features/auth/constants';

const validBody = {
  firstName: 'Jane',
  lastName: 'Doe',
  email: 'jane@example.com',
  password: 'Str0ngPass',
  terms: true,
};

function makeRequest(body: object) {
  return new Request('http://localhost/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('POST /api/auth/register', () => {
  beforeEach(() => {
    vi.mocked(validateRegisterInput).mockReturnValue(null);
  });

  it('refuses an offensive name before an account is made', async () => {
    const signUp = vi.fn();
    vi.mocked(createAdminClient).mockReturnValue({ auth: { signUp } } as any);

    const response = await POST(makeRequest({ ...validBody, lastName: 'Sexslave' }));

    expect(response.status).toBe(422);
    expect((await response.json()).error).toMatch(/last name has language we don’t allow/);
    expect(signUp).not.toHaveBeenCalled();
  });

  it('returns 409 with DUPLICATE_EMAIL when signUp returns "User already registered" error', async () => {
    const mockSupabase = {
      auth: {
        signUp: vi.fn().mockResolvedValue({
          data: { user: null, session: null },
          error: { message: 'User already registered' },
        }),
      },
    };
    vi.mocked(createAdminClient).mockReturnValue(mockSupabase as any);

    const response = await POST(makeRequest(validBody));
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body).toEqual({ error: 'DUPLICATE_EMAIL' });
  });

  it('returns 400 with original error message when signUp returns a different error', async () => {
    const mockSupabase = {
      auth: {
        signUp: vi.fn().mockResolvedValue({
          data: { user: null, session: null },
          error: { message: 'Password should be at least 6 characters' },
        }),
      },
    };
    vi.mocked(createAdminClient).mockReturnValue(mockSupabase as any);

    const response = await POST(makeRequest(validBody));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({ error: 'Password should be at least 6 characters' });
  });

  describe('a successful sign-up', () => {
    const user = { id: 'new-user', identities: [{ id: 'i1' }] };

    function mockAdmin(session: object | null, signUpUser: object = user) {
      const eq = vi.fn().mockResolvedValue({ error: null });
      const update = vi.fn().mockReturnValue({ eq });
      const signUp = vi.fn().mockResolvedValue({
        data: { user: signUpUser, session },
        error: null,
      });
      vi.mocked(createAdminClient).mockReturnValue({
        auth: { signUp },
        from: vi.fn().mockReturnValue({ update }),
      } as any);
      return { signUp, update, eq };
    }

    beforeEach(() => {
      vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3001');
    });

    it('asks for the emailed code when the project confirms email addresses', async () => {
      const { signUp } = mockAdmin(null);
      const response = await POST(makeRequest(validBody));
      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ needsVerification: true });
      // Links in the email point at this app, wherever it runs, not a hardcoded port.
      expect(signUp.mock.calls[0][0].options.emailRedirectTo).toBe(
        'http://localhost:3001/api/auth/callback',
      );
    });

    it('skips the code step when the project confirms accounts automatically', async () => {
      mockAdmin({ access_token: 't' });
      const response = await POST(makeRequest(validBody));
      expect(await response.json()).toEqual({ needsVerification: false });
    });

    it('records when the member accepted the terms, and which terms', async () => {
      const { update, eq } = mockAdmin(null);
      await POST(makeRequest(validBody));
      const written = update.mock.calls[0][0];
      expect(written.terms_version).toBe(TERMS_VERSION);
      expect(Date.now() - new Date(written.terms_accepted_at).getTime()).toBeLessThan(5000);
      expect(eq).toHaveBeenCalledWith('id', 'new-user');
    });

    it('answers DUPLICATE_EMAIL when the address already has a confirmed account', async () => {
      // With confirmations on, Supabase does not error: it returns a user with no identities.
      mockAdmin(null, { id: 'existing', identities: [] });
      const response = await POST(makeRequest(validBody));
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: 'DUPLICATE_EMAIL' });
    });
  });
});
