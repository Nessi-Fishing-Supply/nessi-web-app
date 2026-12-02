/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '../context';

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
    auth.getUser.mockRejectedValue(new TypeError('Failed to fetch'));
    mount();
    await waitFor(() => expect(screen.getByText('signed-out')).toBeInTheDocument());
  });
});
