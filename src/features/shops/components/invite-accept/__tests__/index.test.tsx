/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import type { InvitePageData } from '@/features/shops/types/invite';
import { InviteAccept } from '../index';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('@/features/shops/hooks/use-shop-invites', () => ({
  useAcceptInvite: () => ({ mutate: vi.fn(), isPending: false }),
}));

const invite: InvitePageData = {
  token: 'tok-1',
  shopName: 'Backwater Tackle',
  shopAvatarUrl: null,
  inviterName: 'Dana',
  roleName: 'Manager',
  expiresAt: '2026-10-01T00:00:00.000Z',
  status: 'pending',
};

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
});

describe('InviteAccept', () => {
  it('announces the wait with a busy live region while auth resolves', () => {
    authState.isLoading = true;
    render(<InviteAccept invite={invite} isAuthenticated={false} />);

    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status).toHaveTextContent('Checking your sign-in');
  });

  it('renders no accept or sign-in control while auth is still resolving', () => {
    authState.isLoading = true;
    render(<InviteAccept invite={invite} isAuthenticated={false} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('offers the accept action once a signed-in member is known', () => {
    authState.user = { id: 'member-1' };
    render(<InviteAccept invite={invite} isAuthenticated />);

    expect(screen.getByRole('button', { name: 'Accept Invitation' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('offers sign up and sign in to a signed-out visitor', () => {
    render(<InviteAccept invite={invite} isAuthenticated={false} />);

    expect(screen.getByRole('button', { name: 'Create an Account' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
  });
});
