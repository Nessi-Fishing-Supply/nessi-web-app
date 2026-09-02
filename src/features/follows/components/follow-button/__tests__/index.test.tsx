/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import FollowButton from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast }),
}));

const followService = vi.hoisted(() => ({
  getFollowStatus: vi.fn(),
  getFollowerCount: vi.fn(),
  followTarget: vi.fn(),
  unfollowTarget: vi.fn(),
  getFollowing: vi.fn(),
}));
vi.mock('@/features/follows/services/follow', () => followService);

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  useAuthModalStore.getState().reset();
  followService.getFollowStatus.mockResolvedValue({ is_following: false });
  followService.getFollowerCount.mockResolvedValue({ count: 12 });
});

describe('FollowButton', () => {
  it('opens the login modal for a guest and shows no toast', async () => {
    render(<FollowButton targetType="shop" targetId="shop-1" targetName="Reel Deals" />, {
      wrapper: createWrapper(),
    });
    const button = screen.getByRole('button', { name: 'Follow Reel Deals' });
    await waitFor(() => expect(button).not.toBeDisabled());

    fireEvent.click(button);

    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(showToast).not.toHaveBeenCalled();
    expect(followService.followTarget).not.toHaveBeenCalled();
  });

  it('follows and toasts "Following" for a member', async () => {
    authState.user = { id: 'member-1' };
    followService.followTarget.mockResolvedValue({ success: true });
    render(<FollowButton targetType="shop" targetId="shop-1" targetName="Reel Deals" />, {
      wrapper: createWrapper(),
    });
    const button = screen.getByRole('button', { name: 'Follow Reel Deals' });
    await waitFor(() => expect(button).not.toBeDisabled());

    fireEvent.click(button);

    await waitFor(() => expect(followService.followTarget).toHaveBeenCalledWith('shop', 'shop-1'));
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Following', type: 'success' }),
    );
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});
