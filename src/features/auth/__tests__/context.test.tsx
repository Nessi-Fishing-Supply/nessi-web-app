/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { AuthProvider, AuthSeed, useAuth } from '../context';

const auth = vi.hoisted(() => ({
  getUser: vi.fn(),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
}));
vi.mock('@/libs/supabase/client', () => ({ createClient: () => ({ auth }) }));

function Probe() {
  const { isLoading, isAuthenticated, user } = useAuth();
  return <p>{isLoading ? 'loading' : isAuthenticated ? `user:${user?.id}` : 'signed-out'}</p>;
}

function mount() {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('AuthProvider', () => {
  it('resolves to the signed-in user', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    mount();
    await waitFor(() => expect(screen.getByText('user:u1')).toBeInTheDocument());
  });

  it('resolves to signed out when the lookup returns an error', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: new Error('network') });
    mount();
    await waitFor(() => expect(screen.getByText('signed-out')).toBeInTheDocument());
  });

  it('resolves to signed out, not loading forever, when the lookup rejects', async () => {
    auth.getUser.mockRejectedValue(new TypeError('Couldn’t fetch'));
    mount();
    await waitFor(() => expect(screen.getByText('signed-out')).toBeInTheDocument());
  });
});

describe('AuthSeed', () => {
  function Labeled({ label }: { label: string }) {
    const { isLoading, isAuthenticated, user } = useAuth();
    return (
      <p data-testid={label}>
        {isLoading ? 'loading' : isAuthenticated ? `user:${user?.id}` : 'signed-out'}
      </p>
    );
  }

  function mountSeeded(seed: { id: string } | null | undefined) {
    return render(
      <AuthProvider>
        <Labeled label="shell" />
        <AuthSeed user={seed as never}>
          <Labeled label="page" />
        </AuthSeed>
      </AuthProvider>,
    );
  }

  it('gives the page the server’s member on the first render, before the browser lookup', () => {
    auth.getUser.mockReturnValue(new Promise(() => {}));
    mountSeeded({ id: 'u1' });
    expect(screen.getByTestId('page')).toHaveTextContent('user:u1');
  });

  it('lets the shell above it catch up without waiting for the browser lookup', async () => {
    auth.getUser.mockReturnValue(new Promise(() => {}));
    mountSeeded({ id: 'u1' });
    await waitFor(() => expect(screen.getByTestId('shell')).toHaveTextContent('user:u1'));
  });

  it('yields to the browser’s answer once it lands (signed out in another tab)', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    mountSeeded({ id: 'u1' });
    await waitFor(() => expect(screen.getByTestId('page')).toHaveTextContent('signed-out'));
    expect(screen.getByTestId('shell')).toHaveTextContent('signed-out');
  });

  it('steps aside when the server could not tell, so the page waits as before', () => {
    auth.getUser.mockReturnValue(new Promise(() => {}));
    mountSeeded(undefined);
    expect(screen.getByTestId('page')).toHaveTextContent('loading');
  });

  it('never overrides a session the browser already resolved', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: 'u2' } }, error: null });
    const { rerender } = render(
      <AuthProvider>
        <Labeled label="shell" />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('shell')).toHaveTextContent('user:u2'));
    rerender(
      <AuthProvider>
        <Labeled label="shell" />
        <AuthSeed user={{ id: 'stale' } as never}>
          <Labeled label="page" />
        </AuthSeed>
      </AuthProvider>,
    );
    expect(screen.getByTestId('page')).toHaveTextContent('user:u2');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByTestId('shell')).toHaveTextContent('user:u2');
  });
});
