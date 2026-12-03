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
  authState.isLoading = false;
  useAuthModalStore.getState().reset();
  followService.getFollowStatus.mockResolvedValue({ is_following: false });
  followService.getFollowerCount.mockResolvedValue({ count: 12 });
});

describe('FollowButton — guest', () => {
  it('is a live button for a guest, never fetches status, and opens the follow gate with the name', () => {
    render(<FollowButton targetType="shop" targetId="shop-1" targetName="Reel Deals" />, {
      wrapper: createWrapper(),
    });
    const button = screen.getByRole('button', { name: 'Follow Reel Deals' });
    expect(button).not.toBeDisabled();
    expect(followService.getFollowStatus).not.toHaveBeenCalled();

    fireEvent.click(button);

    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('login');
    expect(s.reason).toBe('follow');
    expect(s.subject).toBe('Reel Deals');
  });

  it('after sign-in the continuation follows the target', async () => {
    followService.followTarget.mockResolvedValue({ success: true });
    render(<FollowButton targetType="member" targetId="m-1" targetName="Dana" />, {
      wrapper: createWrapper(),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Follow Dana' }));
    const continuation = useAuthModalStore.getState().continueWith;
    expect(continuation?.kind).toBe('run');
    if (continuation?.kind === 'run') continuation.run('user-9');
    await waitFor(() => expect(followService.followTarget).toHaveBeenCalledWith('member', 'm-1'));
  });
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

describe('FollowButton — label', () => {
  // Hover used to be React state set on mouse-enter AND focus, so right after a click (the button
  // keeps focus) a new follower saw the button turn red and read "Unfollow". The label is stable.
  it('keeps the label "Following" when pointed at or focused', async () => {
    authState.user = { id: 'member-1' };
    followService.getFollowStatus.mockResolvedValue({ is_following: true });
    render(<FollowButton targetType="shop" targetId="shop-1" targetName="Reel Deals" />, {
      wrapper: createWrapper(),
    });
    const button = await screen.findByRole('button', {
      name: 'Following Reel Deals, activate to unfollow',
    });

    fireEvent.mouseEnter(button);
    fireEvent.focus(button);

    expect(button).toHaveTextContent('Following');
    expect(button).not.toHaveTextContent('Unfollow');
  });
});

describe('FollowButton — count display', () => {
  it('shows the bare count by default', async () => {
    render(<FollowButton targetType="shop" targetId="s-1" targetName="Reel Deals" />, {
      wrapper: createWrapper(),
    });
    expect(await screen.findByText('12')).toBeInTheDocument();
  });

  it('renders no count when showCount is false', async () => {
    render(
      <FollowButton
        targetType="shop"
        targetId="s-1"
        targetName="Reel Deals"
        initialFollowerCount={12}
        showCount={false}
      />,
      { wrapper: createWrapper() },
    );
    await waitFor(() => expect(followService.getFollowerCount).toHaveBeenCalled());
    expect(screen.queryByText('12')).not.toBeInTheDocument();
  });
});

describe('FollowButton before the session is known', () => {
  it('is not disabled while the session resolves, so the tap is kept', () => {
    authState.isLoading = true;
    render(<FollowButton targetType="shop" targetId="shop-1" targetName="Reel Deals" />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByRole('button', { name: 'Follow Reel Deals' })).not.toBeDisabled();
  });

  it('a signed-in member who taps while the session resolves follows, and is never gated', async () => {
    authState.isLoading = true;
    followService.followTarget.mockResolvedValue({ success: true });
    const view = render(
      <FollowButton targetType="shop" targetId="shop-1" targetName="Reel Deals" />,
      { wrapper: createWrapper() },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Follow Reel Deals' }));
    expect(useAuthModalStore.getState().modal).toBeNull();

    authState.isLoading = false;
    authState.user = { id: 'member-1' };
    view.rerender(<FollowButton targetType="shop" targetId="shop-1" targetName="Reel Deals" />);

    expect(useAuthModalStore.getState().modal).toBeNull();
    await waitFor(() => expect(followService.followTarget).toHaveBeenCalledWith('shop', 'shop-1'));
  });
});
